# VIVIE WARDROBE — Landing Page Handoff

## What is included
- `index.html`: approved V15 interactive landing-page prototype, with the uploaded photographic assets and quiz stickers embedded. Open directly in a web browser to preview.

## Preview
1. Download and unzip.
2. Double-click `index.html` to open locally in Chrome or Safari.
3. With a local development server, you can run `python3 -m http.server 8000` from this folder and visit `http://localhost:8000`.

## Design specifications
- Desktop: `max-width: 1200px; width: 100%; margin: 0 auto`.
- Mobile targets: 390px and 440px; safe area padding and a mobile navigation drawer.
- Headline font: Instrument Serif; smaller technical labels in IBM Plex Mono, UI in Space Grotesk. Google Fonts requires internet access unless fonts are otherwise provided via appropriate licensed hosting.
- Product imagery and visual treatments are supplied as embedded data URLs; therefore no separate photos are needed to view this static prototype.

## BEFORE LAUNCH — functional development required
1. **Authentication**: The `Continue with Apple` and `Continue with Google` buttons are *demo placeholders*, not real sign-in. Configure verified OAuth sign-in flows and account linkage (or replace with an email form).
2. **Waitlist**: Connect authentication/email collection to a persistent backend, with consent copy, duplicate handling, welcome/confirmation email, and reliable error/success states. Current prototype does not store signups.
3. **Quiz result**: The three answers drive a client-side archetype result. It is a creative segmentation exercise, not a scientific or measured diagnosis. Save results only with appropriate user consent.
4. **Availability statements**: The `Batch 01 · 5,000 curator places` claim must be supported by an actual limit and an enforced backend rule, or replaced/removed.
5. **Legal links**: Contact, Privacy and Terms need confirmed destinations and actual policy pages; do not publish dead placeholder links.
6. **Rights/attribution**: Confirm commercial permissions for all user-supplied Pinterest/editorial/designer imagery before public launch; replace unlicensed content with approved photographs or artwork.
7. **QA**: Test 390px, 440px, desktop, touch/keyboard access, reduced motion, perceived loading performance, and form behavior.
8. **Deploy**: Any static hosting service can host this prototype; a full production release should be connected to a working backend.

## Current artifact status
Approved *visual direction* only. Not yet a functioning live waitlist or an authenticated app.

## Suggested engineering order
1. Host a private preview; 2. review design on mobile and desktop; 3. replace/clear images; 4. connect waitlist/OAuth and persistence; 5. add legal copy and analytics with consent; 6. production QA; 7. point your chosen domain/subdomain to the deployment.
