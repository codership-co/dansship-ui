import { Button } from 'polpo/components';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { groupList, rewardErrorText } from './reward-text';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { Card, CardContent } from '@components/ui';
import { DansshipAPI, type CreateRedemptionPayload, type RedeemableProduct, type RewardClassOffer } from '@core/api';
import { useCallablePromise, usePromise } from '@hooks';

type Choice = { kind: 'class'; offer: RewardClassOffer } | { kind: 'merch'; offer: RedeemableProduct };

/** «Canjear»: a class and the merch this person can get. `onRedeemed` runs after a successful redemption. */
export function RewardsRedeemTab({ onRedeemed }: { onRedeemed: () => void }) {
  const { t, i18n } = useTranslation();
  const [choice, setChoice] = useState<Choice | null>(null);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.rewards.getCatalog());
  const { call: redeem, isLoading: isRedeeming } = useCallablePromise((payload: CreateRedemptionPayload) =>
    DansshipAPI.rewards.redeem(payload),
  );
  const catalog = response?.ok ? response.data : null;

  if (!catalog) {
    return isLoading || !response ? (
      <div className='grid place-content-center py-12'>
        <SpinnerLoader />
      </div>
    ) : (
      <div className='grid justify-items-center gap-3 py-8'>
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:loadFailed')}</p>
        <Button type='button' color='primary' variant='outlined' size='small' onClick={() => void reFetch()}>
          {t('rewards:retry')}
        </Button>
      </div>
    );
  }

  const confirm = async () => {
    if (!choice) return;

    const { ok, error } = await redeem({
      kind: choice.kind,
      expected_points: choice.offer.points_cost,
      request_id: crypto.randomUUID(),
      ...(choice.kind === 'merch' ? { product_id: choice.offer.id } : {}),
    });

    setChoice(null);

    if (!ok) {
      toast.error(rewardErrorText(i18n, error, 'rewards:errors.generic'));
      void reFetch();

      return;
    }

    toast.success(t(`rewards:redeemed.${choice.kind}`));
    onRedeemed();
  };

  const { class_offer: classOffer, products } = catalog;

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-6'>
      <p className='m-0'>
        <Trans
          i18nKey='rewards:catalog.balance'
          count={catalog.balance}
          components={{ strong: <strong className='text-primary' /> }}
        />
      </p>

      {classOffer ? (
        <Card className='py-5'>
          <CardContent className='grid gap-3 px-5'>
            <h3 className='m-0 text-lg font-semibold'>{t('rewards:catalog.class')}</h3>
            <p className='m-0 text-sm text-muted-foreground'>{classRule(classOffer)}</p>
            {classOffer.classes.length ? (
              <>
                <p className='m-0 text-sm'>
                  <strong>{t('rewards:catalog.choose')}</strong>{' '}
                  {new Intl.ListFormat('es', { type: 'disjunction' }).format(classOffer.classes.map(item => item.name))}
                </p>
                <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
                  <Button
                    type='button'
                    color='primary'
                    variant='solid'
                    size='small'
                    disabled={classOffer.missing_points > 0}
                    onClick={() => setChoice({ kind: 'class', offer: classOffer })}
                  >
                    {t('rewards:catalog.redeemFor', { count: classOffer.points_cost })}
                  </Button>
                  {classOffer.missing_points > 0 ? (
                    <span className='text-sm text-muted-foreground'>
                      {t('rewards:catalog.missing', { count: classOffer.missing_points })}
                    </span>
                  ) : null}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.merchOnly')}</p>
      )}

      <section className='grid gap-3'>
        <h3 className='m-0 text-lg font-semibold'>{t('rewards:catalog.merch')}</h3>
        {products.length ? (
          <>
            <ul className='m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 sm:grid-cols-2'>
              {products.map(product => (
                <li key={product.id} className='flex gap-4 rounded-xl border bg-card p-4'>
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt=''
                      loading='lazy'
                      className='size-20 flex-none rounded-md object-cover'
                    />
                  ) : null}
                  <div className='grid min-w-0 flex-1 content-start gap-2'>
                    <p className='m-0 font-semibold'>{product.name}</p>
                    <p className='m-0 text-sm text-muted-foreground'>{availability(product)}</p>
                    <div>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        disabled={!product.is_available || product.missing_points > 0}
                        aria-label={`${product.name}: ${t('rewards:catalog.redeemFor', { count: product.points_cost })}`}
                        onClick={() => setChoice({ kind: 'merch', offer: product })}
                      >
                        {t('rewards:catalog.redeemFor', { count: product.points_cost })}
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.pickup')}</p>
          </>
        ) : (
          <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.merchEmpty')}</p>
        )}
      </section>

      <ConfirmDialog
        open={choice !== null}
        onOpenChange={open => {
          if (!open) setChoice(null);
        }}
        onConfirm={confirm}
        title={t('rewards:confirm.title', { count: choice?.offer.points_cost ?? 0 })}
        description={choice ? confirmText(choice) : null}
        confirmLabel={t('rewards:confirm.accept')}
        loadingLabel={t('rewards:confirm.processing')}
        cancelLabel={t('rewards:confirm.back')}
        isLoading={isRedeeming}
      />
    </div>
  );

  function classRule(offer: RewardClassOffer) {
    if (!offer.classes.length) return t('rewards:catalog.classNone');

    return offer.limited_by_plan
      ? t('rewards:catalog.classByPlan', { groups: groupList(offer.class_group_names), count: offer.validity_days })
      : t('rewards:catalog.classAny', { count: offer.validity_days });
  }

  function availability(product: RedeemableProduct) {
    if (!product.is_available) return t('rewards:catalog.soldOut');

    return product.missing_points > 0
      ? t('rewards:catalog.missing', { count: product.missing_points })
      : t('rewards:catalog.available');
  }

  function confirmText({ kind, offer }: Choice) {
    const text =
      kind === 'class'
        ? t('rewards:confirm.class', { count: offer.validity_days })
        : t('rewards:confirm.merch', { name: offer.name });

    return (
      <>
        {text}
        {offer.balance_after !== null ? (
          <span className='mt-2 block font-medium text-foreground'>
            {t('rewards:confirm.after', { count: offer.balance_after })}
          </span>
        ) : null}
      </>
    );
  }
}
