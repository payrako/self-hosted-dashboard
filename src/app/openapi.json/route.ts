import schema from "../../../openapi.json";
export function GET() {
  return Response.json(schema);
}
