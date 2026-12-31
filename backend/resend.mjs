// Only controlled codes and HTTP status may cross the provider boundary.
export class MailFailure extends Error {
 constructor(code, status = 503) {
  super(code);
  this.code = code;
  this.status = status;
 }
}

export async function sendResend(mail, apiKey, requestId = crypto.randomUUID()) {
 if (!apiKey?.trim()) throw new MailFailure('mailUnavailable');
 let response;
 try {
  response = await fetch('https://api.resend.com/emails', {
   method: 'POST', redirect: 'manual',
   headers: {
    Authorization: 'Bearer ' + apiKey.trim(),
    'Content-Type': 'application/json',
    'Idempotency-Key': requestId
   },
   body: JSON.stringify(mail)
  });
 } catch {
  console.error({event:'resend-failed',category:'networkError'});
  throw new MailFailure('networkError');
 }
 const payload = await response.json().catch(() => null);
 if (response.ok && typeof payload?.id === 'string' && payload.id.trim()) return payload.id;
 const {status} = response;
 const name = payload?.name;
 let failure = new MailFailure('mailFailed');
 if (status === 429) failure = new MailFailure('mailRate',429);
 else if (status === 401 || ['missing_api_key','restricted_api_key','invalid_api_key','invalid_permission','invalid_from_address'].includes(name))
  failure = new MailFailure('mailUnavailable');
 else if ([400,422].includes(status) && (name === 'invalid_to_address' ||
   (['validation_error','invalid_parameter'].includes(name) && /invalid [`'"]?to[`'"]? (field|address)|recipient address is invalid/i.test(payload?.message || ''))))
  failure = new MailFailure('emailInvalid',400);
 console.error({event:'resend-failed',status,category:failure.code});
 throw failure;
}
