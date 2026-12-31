"use client";
import { Alert, Button, Card } from "@payrako/ui";
export default function ErrorScreen({ reset }: { reset: () => void }) {
  const en =
    typeof document !== "undefined" && document.documentElement.lang === "en";
  return (
    <main className="accessEmpty">
      <Card className="p-stack">
        <h1>Payrako</h1>
        <Alert>
          {en
            ? "Couldn’t load the workspace. Try again. Check your payment history before repeating an action."
            : "Impossible de charger l’espace de travail. Réessayez, puis vérifiez l’historique avant de répéter une opération."}
        </Alert>
        <Button onClick={reset}>{en ? "Retry" : "Réessayer"}</Button>
      </Card>
    </main>
  );
}
