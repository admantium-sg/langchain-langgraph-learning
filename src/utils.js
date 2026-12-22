import { inspect } from "node:util";

const log = (msg) => {
  console.log(inspect(msg, {color: true, depth: null}));
};

export { log };
