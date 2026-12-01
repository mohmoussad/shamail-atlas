import { useEffect, useRef } from "react";
import { useBlocker, useLocation } from "react-router-dom";

/**
 * Blocks in-app navigation and browser unloads while a form is dirty.
 * Call bypassNextNavigation() immediately before an intentional navigation.
 */
export function useUnsavedChanges(dirty: boolean) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const bypassRef = useRef(false);
  const location = useLocation();

  useEffect(() => {
    bypassRef.current = false;
  }, [location.key]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!dirtyRef.current || bypassRef.current) return false;
    return (
      currentLocation.pathname + currentLocation.search !==
      nextLocation.pathname + nextLocation.search
    );
  });

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  return {
    blocker,
    bypassNextNavigation: () => {
      bypassRef.current = true;
    },
  };
}
