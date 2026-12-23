import { Container } from '@components/containers';
import { cn } from '@helpers';

function Bone({ className }: { className?: string }) {
  return <div className={cn('rounded-md bg-secondary', className)} />;
}

function PurpleBone({ className }: { className?: string }) {
  return <div className={cn('rounded-md bg-primary/15', className)} />;
}

function ClassesDayTabSkeleton({ delayMs }: { delayMs: number }) {
  return (
    <section
      className='flex animate-pulse items-center justify-center rounded-2xl bg-white/45 px-2 py-4 text-center md:px-4 md:py-8'
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <section className='grid lg:mr-2 lg:border-r lg:border-r-solid lg:pr-2'>
        <Bone className='mx-auto h-[34px] w-3 xs:h-3.5 xs:w-[38px]' />
        <Bone className='mt-2 hidden h-[11px] w-[52px] sm:block' />
      </section>
      <section className='hidden content-center justify-items-center gap-1.5 lg:grid'>
        <PurpleBone className='h-5 w-[18px]' />
        <Bone className='h-2 w-9' />
      </section>
    </section>
  );
}

function ClassesCardSkeleton({ delayMs, titleClassName }: { delayMs: number; titleClassName: string }) {
  return (
    <section
      className='@container relative grid animate-pulse content-end rounded-2xl bg-[hsl(285_26%_82%)] px-3 pt-20 pb-3.5 sm:p-5 sm:pt-36 lg:pt-28'
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div className='absolute top-0 right-0 m-3 h-7 w-[78px] rounded-2xl bg-white/60 sm:m-4 sm:h-8 sm:w-[88px]' />
      <section className='grid gap-3 rounded-xl bg-white/50 px-3 pt-3.5 pb-8 backdrop-blur-md sm:px-7 sm:pb-9 @3xl:mx-auto @3xl:w-full @3xl:max-w-140 @3xl:px-8 @3xl:pt-5 @3xl:pb-20'>
        <PurpleBone className={cn('mx-auto h-[22px] sm:h-[26px]', titleClassName)} />
        <section className='grid grid-cols-[62px_minmax(0,1fr)] items-center gap-2.5 sm:grid-cols-[1fr_1.6fr] @3xl:grid-cols-[auto_auto] @3xl:justify-center @3xl:gap-10'>
          <section className='grid justify-items-center gap-1.5'>
            <PurpleBone className='size-14 rounded-full border-2 border-primary/25 sm:size-20' />
            <PurpleBone className='h-[13px] w-12 sm:w-24' />
          </section>
          <section className='grid gap-3'>
            <Bone className='h-4 w-4/5 max-w-52 @3xl:w-52' />
            <Bone className='h-4 w-3/5 max-w-40 @3xl:w-40' />
          </section>
        </section>
      </section>
      <div className='absolute top-full left-1/2 h-11 w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-[10px] bg-primary/20 @3xl:top-auto @3xl:bottom-10 @3xl:translate-y-0' />
    </section>
  );
}

export function ClassesCardsSkeleton() {
  return (
    <section className='grid gap-12' aria-hidden>
      <ClassesCardSkeleton delayMs={0} titleClassName='w-3/5 max-w-70' />
      <ClassesCardSkeleton delayMs={150} titleClassName='w-1/2 max-w-60' />
    </section>
  );
}

export function ClassesCalendarSkeleton() {
  return (
    <section className='grid gap-8' aria-hidden>
      <section className='grid grid-flow-col overflow-x-auto pb-4 xs:pb-8 sm:gap-4'>
        {Array.from({ length: 7 }).map((_, index) => (
          <ClassesDayTabSkeleton key={index} delayMs={index * 80} />
        ))}
      </section>

      <Container className='lg:hidden grid grid-flow-col items-center justify-between gap-8 bg-white/40 py-4'>
        <div className='grid gap-2'>
          <Bone className='h-4 w-24' />
          <Bone className='h-3 w-[72px]' />
        </div>
        <div className='grid justify-items-center gap-1.5'>
          <PurpleBone className='h-5 w-[18px]' />
          <Bone className='h-2 w-10' />
        </div>
      </Container>

      <ClassesCardsSkeleton />
    </section>
  );
}
