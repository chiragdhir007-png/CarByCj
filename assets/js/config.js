/*
 * Cars by CJ — site configuration
 * ------------------------------------------------------------
 * endpoint:      'netlify' when the site is hosted on Netlify: leads are saved in Netlify Forms
 *                (Site > Forms > pre-approval) and emailed to you. Or an HTTPS URL that
 *                receives the application as JSON (POST).
 *                Point this at a server-side relay (serverless function, Zapier/Make
 *                webhook, or the CRM's own web-form endpoint). Never put a CRM API
 *                key in this file — anything here is public.
 *                Leave empty ('') to run in demo mode: the form completes normally
 *                and logs the payload to the browser console instead of sending it.
 * googleMapsKey: Optional. Turns on address autocomplete (step 3) using Google
 *                Places API (New). In Google Cloud: enable "Places API (New)" and
 *                "Maps JavaScript API", and restrict the key to your domain
 *                (HTTP referrer restriction). Empty = plain address fields.
 * phone:         Shown in the header, footer and the form's error message.
 */
window.CBC_CONFIG = {
  endpoint: 'netlify',   // 'netlify' = leads go to Netlify Forms (free). '' = demo mode. Or an HTTPS URL for a CRM relay.
  timeoutMs: 15000,
  googleMapsKey: '',
  phoneDisplay: '(343) 700-8851',
  phoneHref: 'tel:+13437008851'
};
