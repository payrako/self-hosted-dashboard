import schema from "../../../merchant.json";
export function GET() {
  return Response.json(schema);
}
