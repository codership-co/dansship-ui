import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

const CampaignHoldCountContext = createContext(0);
const SetCampaignHoldCountContext = createContext<Dispatch<SetStateAction<number>> | null>(null);

/** Lets a screen keep the entry pop-ups (unclaimed gift, survey) waiting while the person is in the middle of something. */
export function CampaignHoldProvider({ children }: { children: ReactNode }) {
  const [holdCount, setHoldCount] = useState(0);

  return (
    <SetCampaignHoldCountContext.Provider value={setHoldCount}>
      <CampaignHoldCountContext.Provider value={holdCount}>{children}</CampaignHoldCountContext.Provider>
    </SetCampaignHoldCountContext.Provider>
  );
}

/** Holds the entry pop-ups while `active`; they are released when it turns false or the screen unmounts. */
export function useHoldCampaigns(active: boolean) {
  const setHoldCount = useContext(SetCampaignHoldCountContext);

  useEffect(() => {
    if (!active || !setHoldCount) return;

    setHoldCount(count => count + 1);

    return () => setHoldCount(count => count - 1);
  }, [active, setHoldCount]);
}

export function useAreCampaignsOnHold() {
  return useContext(CampaignHoldCountContext) > 0;
}
