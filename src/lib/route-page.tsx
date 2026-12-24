import type { ReactNode } from "react";

/**
 * Server stand-ins for the pages. Pages use the wallet libraries, which only run in a
 * browser, so each route file picks the real page in the browser and one of these on
 * the server (the server sends the page head and the loading shell; see AppBootstrap).
 */
export const ServerPage = (): ReactNode => null;
export const ServerWrapper = (_props: { children?: ReactNode }): ReactNode => null;
