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

The `cards` service runs `/srv/card-server` on port 8090, which only the server itself can reach. Caddy passes `/cards/ws`, `/boards/ws`, `/poker/ws`, `/arcade/ws`, `/dawn/ws`, `/ghost/ws`, `/schnauzer/ws`, `/party/ws`, `/rent/ws` and `/boards/api/` to it. Rooms are saved in `/var/lib/cards/`, as `rooms.json`, `boards.json`, `poker.json`, `arcade.json`, `dawn.json`, `ghost.json`, `schnauzer.json`, `party.json` and `rent.json`. It also reads the rules of the board, poker and arcade games, The 2 A.M. Ghost, Sit. Stay. Hide., The House Always Moves and Rent Is Due from `/srv/site/`.

`nightly.timer` starts `nightly.service` just after 2 am US Central time to make puzzles and review games: see [nightly.md](nightly.md). Before that, `painter.timer` starts `painter.service`, which paints the pictures for The 2 A.M. Ghost in `/var/lib/dreams`, where Caddy and the room server read them: see [ghost.md](ghost.md). The painter is in `/srv/painter`, and its Python libraries in `/srv/painter-venv`. After both, `forge.service` makes maps for Hold Till Dawn in `/var/lib/streets`: see [dawn.md](dawn.md). Last, `pictures.service` makes pictures for Sit. Stay. Hide. in `/var/lib/schnauzer`: see [schnauzer.md](schnauzer.md).

## Useful commands on the server

    systemctl status cards
    sudo journalctl -u cards -n 50
    systemctl list-timers nightly.timer
    sudo journalctl -u nightly -n 50
    sudo journalctl -u painter -n 50
    sudo journalctl -u forge -n 50
    sudo journalctl -u pictures -n 50
    systemctl status caddy
    sudo journalctl -u caddy -n 50
    sudo iptables -S INPUT

The firewall rules from before the web ports were opened are in `/etc/iptables/rules.v4.before-caddy`.

## If the server disappears

Oracle can reclaim Always Free machines that sit idle. For this type of machine, [that means](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) that over 7 days its processor was under 20% busy at the 95th percentile, and its network use was under 20%. The nightly work should keep the processor above that, because it runs for about 3 hours 45 minutes and only about 72 minutes a day are needed. Oracle holds the machine at 25% however much runs at once, so more programs together don't help, only more time does. It is not a guarantee: check **CPU utilization** under **Metrics** on the instance's page in the Oracle website, and raise `PUZZLE_HOURS` in `deploy/nightly.service` if the nightly peak is under 20%.

Nothing on the server is unique except games in progress, saved games and old puzzles, so set up a new one with the steps above.
