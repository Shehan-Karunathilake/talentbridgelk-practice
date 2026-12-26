# React + Vite

## Restricted Preview

For a Vercel Preview deployment, set `VITE_PREVIEW_MODE=true` and
`VITE_PREVIEW_API_URL` to that deployment's separate HTTPS preview backend.
The preview URL must differ from `VITE_API_URL`; preview builds use only the
preview URL and expose public, read-only browsing. Sign-in, registration,
applications, CVs, and account pages are disabled. Set
`VITE_PREVIEW_MODE=false` in Production. Vercel Preview builds must explicitly
enable preview mode.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
