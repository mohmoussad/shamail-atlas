import { useEffect } from "react";

const APP_NAME = "أطلس أسانيد الشمائل المحمدية";

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
