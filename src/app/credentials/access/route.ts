import { proxy } from "../proxy";
export function POST(request: Request) {
  return proxy(request, false);
}
