# The server

An Oracle Cloud Always Free machine running Ubuntu 24.04, with 1 GB of memory. [Caddy](https://caddyserver.com) serves the files in `/srv/puzzles` and gets and renews the HTTPS certificate by itself. DuckDNS points the domain at the server.

## Setting up a new server

1. Point the DuckDNS name at the new server's IP address.
2. Open ports 80 and 443 in Oracle's firewall (below).
3. Run `bash scripts/setup-server.sh`. It opens the same ports on the machine and installs Caddy and Node.js.
4. Run `bash scripts/deploy.sh`.

## Two firewalls

A connection has to get through both:

- **Oracle's security list**, in the Oracle Cloud website. It needs ingress rules from `0.0.0.0/0` for TCP ports 80 and 443.
- **iptables**, on the machine. The setup script adds this rule and saves it.

If a port times out from outside but works on the server itself, check the security list first.

## Card rooms

The `cards` service runs `/srv/card-server` on port 8090, which only the server itself can reach. Caddy passes `/cards/ws` and `/boards/ws` to it. Rooms are saved in `/var/lib/cards/`, as `rooms.json` and `boards.json`. It also reads the board game rules from `/srv/site/`.

## Useful commands on the server

    systemctl status cards
    sudo journalctl -u cards -n 50
    systemctl status caddy
    sudo journalctl -u caddy -n 50
    sudo iptables -S INPUT

The firewall rules from before the web ports were opened are in `/etc/iptables/rules.v4.before-caddy`.

## If the server disappears

Oracle can reclaim Always Free machines that sit idle. Nothing on the server is unique except card games in progress, so set up a new one with the steps above.
