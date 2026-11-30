# Test fixtures

Unchanged answers saved from public services on 30 November 2026 (their sha256 are listed at the end). Tests that need a claim text in a gist or a TXT record start from these answers and change only the field under test, in the test itself.

| File | Request |
|---|---|
| `gist-answer.json` | `GET https://api.github.com/gists/a1eda964d67123e35c82beeff10f3839` |
| `user-gists-answer.json` | `GET https://api.github.com/users/rh-operator-bundle-bot/gists?per_page=3` |
| `doh-cloudflare-dmarc.json` | `GET https://cloudflare-dns.com/dns-query?name=_dmarc.github.com&type=TXT` (`accept: application/dns-json`) |
| `doh-google-dmarc.json` | `GET https://dns.google/resolve?name=_dmarc.github.com&type=TXT` |
| `doh-cloudflare-many.json` | `GET https://cloudflare-dns.com/dns-query?name=github.com&type=TXT` |
| `doh-cloudflare-none.json` | `GET https://cloudflare-dns.com/dns-query?name=_cartouche.example.com&type=TXT` |
| `doh-google-none.json` | `GET https://dns.google/resolve?name=_cartouche.example.com&type=TXT` |
| `transfers-answer.json` | `GET https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=transfer.recipient%3D%27qor15zllqqv34lp8wp7z6waen2rr77zgme2qhgy57x%27&limit=50&order_by=ORDER_BY_DESC` |

sha256:

```text
45eb4da32c350957d755f93cda3c4a1c45d268baaf01cd1cc994940958e4a224  doh-cloudflare-dmarc.json
d5c493041782dfbc4f7323f9514737c24cd53aab54733b80260eaabf255e02f9  doh-cloudflare-many.json
95cd15663626e35f76858b818be3d9123ec3a23480e5e3d483b5dc770daa6e68  doh-cloudflare-none.json
b9b8a0fcbfa7566d6765cc10a92a823ad8ac4e57aecb2c1282a3fd16bf3d288c  doh-google-dmarc.json
aec8e7c61daacf9d0479ace8e0e05f23784309868c55302a57580032030f72b6  doh-google-none.json
d9e1897705d0d796480d8ea9143974d9efa2afc52c62b362e6b8cf91813c2598  gist-answer.json
6a44f3529329c53abb86278b5d719aeafea803588dbbc2e46703c8ea29e50cf7  user-gists-answer.json
7d641b4e133532ec6b67e3de8c95d8f5a3333863446629ed660c4a08a089cb3b  transfers-answer.json
```
