# HTTPS Tunnel Setup

## What this does

This project now uses `cloudflared` to expose local Django as an HTTPS URL for WeChat real-device debugging.

## Files

- `start_django_dev.ps1`: starts Django on `0.0.0.0:8000`
- `start_https_tunnel.ps1`: starts a Cloudflare quick tunnel and writes the HTTPS API base URL into:
  - `wx_small_code_micro_archieve_journal/utils/local-dev-config.js`
- `stop_https_tunnel.ps1`: stops the tunnel and clears the API override

## Daily workflow

Open terminal 1:

```powershell
cd D:\Code\micro_archieve_journal
.\start_django_dev.ps1
```

Open terminal 2:

```powershell
cd D:\Code\micro_archieve_journal
.\start_https_tunnel.ps1
```

When terminal 2 prints a `https://...trycloudflare.com` URL, recompile the mini program and start real-device debugging.

## Stop

```powershell
cd D:\Code\micro_archieve_journal
.\stop_https_tunnel.ps1
```

## Notes

- Quick tunnel URLs change every time you restart the tunnel.
- The script automatically writes the new URL into `local-dev-config.js`, so you do not need to edit `config.js` by hand.
- This is suitable for development and real-device debugging, not production deployment.
