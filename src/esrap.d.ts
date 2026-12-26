import "esrap";

// esrap 2.4.2's public declaration re-exports itself and loses this export.
declare module "esrap" {
  export { Context } from "../node_modules/esrap/types/context";
}
