<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/0f00036e-af6b-404d-a020-a37cf47a06aa

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Production receipt verification

The Express backend handles `/api/orders/verify-receipt` and requires `GEMINI_API_KEY` in the
backend runtime environment. Configure it as a server-side secret in the hosting service; do not
add it to frontend `VITE_*` variables or commit it to source control. If the frontend is hosted
separately from the Express backend, configure the frontend host to rewrite `/api/*` requests to
that backend so the relative API calls stay on the correct service.

The owner dashboard may run on a separate local/AI Studio origin. Set
`VITE_RECEIPT_STORAGE_ORIGIN` to the public Express backend origin so stored relative receipt
paths load from the server that holds the uploaded files.
