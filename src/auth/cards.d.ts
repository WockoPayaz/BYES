export function exportFronts(progress: (message: string) => void, certificates?: boolean): Promise<string>;
export function exportObserverFronts(
  progress: (message: string) => void,
  listPage: (page: number) => Promise<{
    total: number;
    rows: {code: string; full_name: string | null; verified_at: string | null}[];
  }>,
  certificates?: boolean,
): Promise<string>;
