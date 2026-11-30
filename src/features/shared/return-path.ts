// Merkt sich die zuletzt besuchte Listenseite (Übersicht oder Verlauf samt Filtern). Die Eintragsansicht kehrt
// dorthin zurück, auch nach Bearbeiten (ersetzt die Bearbeiten-Seite) oder Löschen. Nur im Speicher der Seite.
import { useEffect } from 'react';
import { useLocation } from 'react-router';

let last = '/verlauf';

export const returnPath = (): string => last;

/** In Listenseiten aufrufen: speichert Pfad und Filter bei jeder Änderung. */
export function useRememberReturnPath(): void {
  const { pathname, search } = useLocation();
  useEffect(() => {
    last = `${pathname}${search}`;
  }, [pathname, search]);
}
