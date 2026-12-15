export function shouldPreserveAppAfterSessionRefetchError(isRefetchError: boolean, httpStatus?: number): boolean {
  return isRefetchError && httpStatus !== 401 && httpStatus !== 403;
}
