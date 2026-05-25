import { useCallback, useEffect, useState } from "react";
import { APP_CONSTRAINTS } from "@/config/appConstraints";

type LocationPermissionState = "granted" | "denied" | "prompt" | "unsupported";

export function useLocationPermission() {
  const [state, setState] = useState<LocationPermissionState>("prompt");

  const request = useCallback(async () => {
    if (!navigator.geolocation) {
      setState("unsupported");
      return null;
    }
    return new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setState("granted");
          resolve(pos);
        },
        (err) => {
          setState(err.code === err.PERMISSION_DENIED ? "denied" : "prompt");
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: APP_CONSTRAINTS.permissions.geolocationTimeoutMs }
      );
    });
  }, []);

  useEffect(() => {
    request();
  }, [request]);

  return {
    state,
    granted: state === "granted",
    request,
  };
}

