# Runbook — WhatsApp go-live

1. Meta Business + WABA + phone number.
2. Set `WHATSAPP_VERIFY_TOKEN` (not `change-me`), `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`. Set `NEXT_PUBLIC_WHATSAPP_E164` to the public shop number in digits only so Contact, Delivery, and the footer can open WhatsApp chat.
3. Callback URL: `https://<api-host>/api/v1/webhooks/whatsapp` (GET verify + POST inbound).
4. Production refuses unsigned callbacks when the app secret is missing.
5. Customer flow: say hi → “hijabs” or “black abaya” → reply with a number to add → CART → CHECKOUT → Stripe payment link. `CAT:` and `ADD:` still work.
6. Broadcasts are ADMIN-only and only to `whatsappOptIn` users.

