# Micro Achievement Ledger Mini Program

This repository now uses a request-driven frontend structure for WeChat Mini Program pages.

## Current frontend data flow

- `app.js`: app bootstrap and WeChat login
- `utils/config.js`: API base URL and storage keys
- `utils/request.js`: shared request wrapper
- `utils/api.js`: backend API methods based on `API_INTERACTION_SPEC.md`
- `pages/home`: home overview, calendar, diary requests
- `pages/checkin`: user tasks, template library, record submission
- `pages/footprint`: reports and achievements
- `pages/profile`: profile, sync, custom task summary

## Backend contract

The frontend request layer is aligned with:

- `API_INTERACTION_SPEC.md`
- `mysql_schema.sql`

## Notes

- `utils/store.js` is kept only as the old local-demo implementation and is no longer used by the main pages.
- Update `utils/config.js` before real deployment if your Django API host is not `http://127.0.0.1:8000/api/v1`.
