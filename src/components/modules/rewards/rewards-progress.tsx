interface RewardsProgressProps {
  label: string;
  current: number;
  target: number;
}

/** Progress bar of a medal or a challenge. */
export const RewardsProgress = ({ label, current, target }: RewardsProgressProps) => (
  <progress
    aria-label={label}
    className='h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-gray-200 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary'
    value={current}
    max={target}
  />
);
