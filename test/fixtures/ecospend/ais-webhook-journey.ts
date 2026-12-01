export const AIS_JOURNEY_CONSENT_ID = 'd9f033f4-efb8-49f2-8cd3-6cff70c746ac'
export const AIS_JOURNEY_ACCOUNT_ID = '48bd74be-8804-4805-a157-424b8a1fef6d'
// every webhook received for one sandbox consent journey in the order it arrived on the queue
export const aisJourneyWebhookBodies = [
  '{"record_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac","event_timestamp":"2026-11-30T17:10:19.373+00:00","event_id":"42b80434-1ae8-4277-a74b-8886b79aed3e","record_type":"ConsentTransaction","event_value":"Processed"}',
  '{"event_timestamp":"2026-11-30T17:10:19.43+00:00","event_id":"d69cc04d-a4de-49fa-b33b-8fcd2491557b","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"ScheduledPayments","event_value":"Created","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}',
  '{"event_timestamp":"2026-11-30T17:10:19.696+00:00","event_id":"dc0aa0e7-09c7-4d82-8da2-b524be8545cb","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"AccountTransaction","event_value":"Processed","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}',
  '{"event_timestamp":"2026-11-30T17:10:19.898+00:00","event_id":"d070b876-bc8c-4472-98fc-18a61a8b9e60","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"StandingOrders","event_value":"Failed","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}',
  '{"event_timestamp":"2026-11-30T17:10:19.109+00:00","event_id":"21e06800-301c-4539-b474-30401f8c7766","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"Account","event_value":"Created","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}',
  '{"record_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac","event_timestamp":"2026-11-30T17:10:17.547+00:00","event_id":"59285dd9-0eba-4022-87b3-ba4d3f3375a8","record_type":"Consent","event_value":"Authorized"}',
  '{"event_timestamp":"2026-11-30T17:10:19.566+00:00","event_id":"a5d7df83-9a4f-4bd0-be09-df5bbe70c473","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"AccountTransaction","event_value":"Created","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}',
  '{"event_timestamp":"2026-11-30T17:10:22.095+00:00","event_id":"4536b8bf-1a82-47d5-9c5d-c12309b0c345","record_id":"48bd74be-8804-4805-a157-424b8a1fef6d","record_type":"DirectDebits","event_value":"Created","consent_id":"d9f033f4-efb8-49f2-8cd3-6cff70c746ac"}'
]
