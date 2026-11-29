export type CampaignPlate = 'ribbons' | 'balance' | 'fruit'

export function campaignPlate(name: CampaignPlate, mobile = false) {
  return import.meta.env.BASE_URL + 'assets/campaign/' + name + (mobile ? '-sm' : '') + '.webp'
}

export function CampaignImage({ name, enabled }: { name: CampaignPlate; enabled: boolean }) {
  // Keep the element in the DOM so the scrubbing timelines can target it before its URL is requested.
  return (
    <img
      alt=""
      src={enabled ? campaignPlate(name) : undefined}
      srcSet={enabled ? campaignPlate(name, true) + ' 768w, ' + campaignPlate(name) + ' 1536w' : undefined}
      sizes="(max-width: 820px) 100vw, 70vw"
      width="1536"
      height="1024"
      decoding="async"
    />
  )
}
