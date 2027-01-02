// Other apps share photos to this address. The service worker takes them before they get here; without one they cannot be kept, so the panel opens empty.
const open = (req: Request) => Response.redirect(new URL('/?add=prove', req.url), 303);
export const POST = open, GET = open;
