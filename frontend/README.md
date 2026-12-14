# Card Engine website

The React app behind [cardengine.site](https://www.cardengine.site): landing page, sign-in, dashboard, account page,
card editor and the in-browser card generator.

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build    # output in dist/
```

It needs the API running, and `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID` in `.env.development`.

- [Project README](../README.md): features, full setup and API routes
- [Engineering design document](../docs/ENGINEERING.md): how it works and why
