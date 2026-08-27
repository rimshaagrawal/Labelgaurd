# LabelGuard Inspector — Production Integration Notes

The current project is a frontend-first review experience with demo data and an AI-ready scan state machine. The scaffold intentionally keeps the server and database layers untouched; the notes below define the production wiring required for a Next.js/Supabase deployment.

## Required environment variables

| Variable | Purpose | Where to store it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Local `.env.local` and Vercel Project Settings |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-safe Supabase client key | Local `.env.local` and Vercel Project Settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Storage/database writes | Vercel only; never expose to the browser |
| `GEMINI_API_KEY` | Gemini Vision request credential | Vercel only; never expose to the browser |

## Supabase records

The UI expects an `inspections` record to contain an identifier, source image URL, detected JSON output, final compliance status, and created timestamp. A companion `products` record should hold brand, product name, image URL, manufacturer details, country of origin, and an optional inspection relationship. Enable a private Storage bucket for original uploads and expose only signed URLs or deliberately public evidence URLs.

## Scan route contract

The production `/api/scan` route should accept a multipart form field named `image`. Its server-side sequence is: validate MIME type and file size; upload the original to Supabase Storage; call Gemini Vision with the image bytes or a signed URL; validate the structured JSON response; persist the inspection record; and return the persisted inspection plus the image URL.

The model response should preserve detected values alongside rule-level outcomes. At minimum, return `mrp`, `tax_statement`, `net_quantity`, `quantity_unit`, `manufacturing_date`, `manufacturer_name`, `manufacturer_address`, `consumer_care`, `country_of_origin`, `violations[]`, and `overall_status` with either `COMPLIANT` or `NON_COMPLIANT`. Treat uncertain readings as `REVIEW` rather than silently passing them.

## Prompt guardrails

The Gemini prompt should explicitly say that the image is packaging evidence, not a request to infer missing text. It should require exact transcription only when legible, mark unreadable fields as `NOT_DETECTED`, compare units against standard SI notation, and cite the visual evidence for every violation. Validate against a server-side schema before storing the response.

## Frontend replacement points

Replace the demo `startScan` timeout in `client/src/pages/Scan.tsx` with a `fetch('/api/scan', { method: 'POST', body: formData })` call. Replace the static repository arrays in `Overview.tsx` and `Dashboard.tsx` with Supabase queries. Keep the existing empty, loading, error, and review states; those are the intended interaction contract for the production data layer.

## Deployment note

This project is currently scaffolded as a managed React/Tailwind frontend rather than a Next.js App Router repository. The visual and interaction work is complete in the managed project; if a literal Next.js/Vercel deployment is required, port the page components and route contracts into a Next.js app, then connect the same Supabase and Gemini environment variables in Vercel.
