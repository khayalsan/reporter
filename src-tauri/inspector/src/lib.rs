use netstat2::{get_sockets_info, AddressFamilyFlags, ProtocolFlags, ProtocolSocketInfo, TcpState};
use serde::Serialize;
use std::{
    collections::{BTreeMap, BTreeSet},
    net::IpAddr,
};
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum Protocol {
    Tcp,
    Udp,
}

#[derive(Debug, Serialize)]
pub struct ProcessOwner {
    pid: u32,
    name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Endpoint {
    port: u16,
    protocol: Protocol,
    address: IpAddr,
    owners: Vec<ProcessOwner>,
}

type Endpoints = BTreeMap<(u16, Protocol, IpAddr), BTreeSet<u32>>;

#[cfg(target_os = "linux")]
mod linux;

fn sockets_from_os() -> Result<Endpoints, netstat2::error::Error> {
    let sockets = get_sockets_info(
        AddressFamilyFlags::IPV4 | AddressFamilyFlags::IPV6,
        ProtocolFlags::TCP | ProtocolFlags::UDP,
    )?;

    let mut endpoints = Endpoints::new();
    for socket in sockets {
        let protocol = match &socket.protocol_socket_info {
            ProtocolSocketInfo::Tcp(tcp) if tcp.state == TcpState::Listen => Protocol::Tcp,
            ProtocolSocketInfo::Tcp(_) => continue,
            ProtocolSocketInfo::Udp(_) => Protocol::Udp,
        };
        if socket.local_port() != 0 {
            endpoints
                .entry((socket.local_port(), protocol, socket.local_addr()))
                .or_default()
                .extend(socket.associated_pids.into_iter().filter(|pid| *pid != 0));
        }
    }

    Ok(endpoints)
}

pub fn list_endpoints() -> Result<Vec<Endpoint>, String> {
    let endpoints = sockets_from_os()
        .or_else(|error| {
            #[cfg(target_os = "linux")]
            {
                linux::read_endpoints()
                    .map_err(|fallback| format!("{error}; /proc fallback: {fallback}"))
            }
            #[cfg(not(target_os = "linux"))]
            Err(error.to_string())
        })
        .map_err(|error| format!("Could not read local sockets: {error}"))?;

    let pids: Vec<_> = endpoints
        .values()
        .flatten()
        .map(|&pid| Pid::from_u32(pid))
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect();
    let mut system = System::new();
    if !pids.is_empty() {
        system.refresh_processes_specifics(
            ProcessesToUpdate::Some(&pids),
            false,
            ProcessRefreshKind::nothing(),
        );
    }

    Ok(endpoints
        .into_iter()
        .map(|((port, protocol, address), pids)| Endpoint {
            port,
            protocol,
            address,
            owners: pids
                .into_iter()
                .map(|pid| ProcessOwner {
                    pid,
                    name: system
                        .process(Pid::from_u32(pid))
                        .map(|process| process.name().to_string_lossy().into_owned())
                        .filter(|name| !name.is_empty()),
                })
                .collect(),
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::{list_endpoints, Protocol};
    use std::net::{Ipv4Addr, TcpListener, TcpStream, UdpSocket};

    #[test]
    fn reports_bound_tcp_and_udp_without_showing_tcp_clients() {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let client = TcpStream::connect(listener.local_addr().unwrap()).unwrap();
        let (_accepted, _) = listener.accept().unwrap();
        let udp = UdpSocket::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let endpoints = list_endpoints().unwrap();

        for (address, protocol) in [
            (listener.local_addr().unwrap(), Protocol::Tcp),
            (udp.local_addr().unwrap(), Protocol::Udp),
        ] {
            let endpoint = endpoints
                .iter()
                .find(|row| {
                    row.port == address.port()
                        && row.address == address.ip()
                        && row.protocol == protocol
                })
                .expect("the loopback endpoint should be visible");
            assert!(endpoint
                .owners
                .iter()
                .any(|owner| owner.pid == std::process::id()));
        }

        let client_addr = client.local_addr().unwrap();
        assert!(!endpoints.iter().any(|row| row.port == client_addr.port()
            && row.address == client_addr.ip()
            && row.protocol == Protocol::Tcp));
    }
}
