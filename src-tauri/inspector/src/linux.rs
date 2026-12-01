// Some sandboxes deny NETLINK_INET_DIAG but still expose these read-only tables.
use super::{Endpoints, Protocol};
use std::{
    collections::{BTreeSet, HashMap},
    fs, io,
    net::{IpAddr, Ipv4Addr, Ipv6Addr},
    path::Path,
};

type Inodes = HashMap<u64, BTreeSet<u32>>;

pub(super) fn read_endpoints() -> io::Result<Endpoints> {
    let mut sockets = Vec::new();
    for (table, protocol, ipv6) in [
        ("tcp", Protocol::Tcp, false),
        ("tcp6", Protocol::Tcp, true),
        ("udp", Protocol::Udp, false),
        ("udp6", Protocol::Udp, true),
    ] {
        let path = Path::new("/proc/net").join(table);
        let contents = match fs::read_to_string(&path) {
            Ok(contents) => contents,
            Err(error) if ipv6 && error.kind() == io::ErrorKind::NotFound => continue,
            Err(error) => {
                return Err(io::Error::new(
                    error.kind(),
                    format!("{}: {error}", path.display()),
                ))
            }
        };
        sockets.extend(
            contents
                .lines()
                .skip(1)
                .filter_map(|line| parse_socket(line, protocol, ipv6)),
        );
    }

    let mut owners: Inodes = sockets
        .iter()
        .filter(|row| row.inode != 0)
        .map(|row| (row.inode, BTreeSet::new()))
        .collect();
    if !owners.is_empty() {
        attach_pids(&mut owners);
    }

    let mut endpoints = Endpoints::new();
    for row in sockets {
        let entry = endpoints
            .entry((row.port, row.protocol, row.address))
            .or_default();
        if let Some(pids) = owners.get(&row.inode) {
            entry.extend(pids.iter().copied());
        }
    }
    Ok(endpoints)
}

struct Socket {
    address: IpAddr,
    port: u16,
    inode: u64,
    protocol: Protocol,
}

fn parse_socket(line: &str, protocol: Protocol, ipv6: bool) -> Option<Socket> {
    let mut columns = line.split_ascii_whitespace();
    let (address, port) = columns.nth(1)?.split_once(':')?;
    let state = columns.nth(1)?;
    if protocol == Protocol::Tcp && state != "0A" {
        return None;
    }
    let port = u16::from_str_radix(port, 16).ok()?;
    if port == 0 {
        return None;
    }
    let inode = columns.nth(5)?.parse().ok()?;
    let address = if ipv6 {
        if address.len() != 32 || !address.is_ascii() {
            return None;
        }
        let mut bytes = [0; 16];
        for (i, output) in bytes.chunks_exact_mut(4).enumerate() {
            let word = u32::from_str_radix(&address[i * 8..(i + 1) * 8], 16).ok()?;
            output.copy_from_slice(&word.to_ne_bytes());
        }
        IpAddr::V6(Ipv6Addr::from(bytes))
    } else {
        let word = u32::from_str_radix(address, 16).ok()?;
        IpAddr::V4(Ipv4Addr::from(word.to_ne_bytes()))
    };
    Some(Socket {
        address,
        port,
        inode,
        protocol,
    })
}

fn attach_pids(owners: &mut Inodes) {
    let Ok(processes) = fs::read_dir("/proc") else {
        return;
    };
    for process in processes.flatten() {
        let Some(pid) = process
            .file_name()
            .to_str()
            .and_then(|name| name.parse::<u32>().ok())
        else {
            continue;
        };
        let Ok(descriptors) = fs::read_dir(process.path().join("fd")) else {
            continue;
        };
        for entry in descriptors.flatten() {
            let Ok(target) = fs::read_link(entry.path()) else {
                continue;
            };
            let Some(inode) = target.to_str().and_then(|target| {
                target
                    .strip_prefix("socket:[")?
                    .strip_suffix(']')?
                    .parse::<u64>()
                    .ok()
            }) else {
                continue;
            };
            if let Some(pids) = owners.get_mut(&inode) {
                pids.insert(pid);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ipv4_and_ipv6_in_kernel_byte_order() {
        let ipv4 = format!("{:08X}", u32::from_ne_bytes([127, 0, 0, 1]));
        let ipv6 = format!(
            "000000000000000000000000{:08X}",
            u32::from_ne_bytes([0, 0, 0, 1])
        );
        for (address, v6, expected) in [(ipv4, false, "127.0.0.1"), (ipv6, true, "::1")] {
            let line = format!("0: {address}:1F90 00000000:0000 0A 0:0 0:0 0 1000 0 42 1 0");
            let socket = parse_socket(&line, Protocol::Tcp, v6).unwrap();
            assert_eq!(socket.address.to_string(), expected);
            assert_eq!(socket.port, 8080);
            assert_eq!(socket.inode, 42);
            assert!(parse_socket(&line.replace(" 0A ", " 01 "), Protocol::Tcp, v6).is_none());
        }
    }
}
