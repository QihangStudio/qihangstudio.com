// Keep provider responses, recipient addresses and credentials out of logs.
export async function sendResend(mail, apiKey, requestId = crypto.randomUUID()) {
 if (!apiKey?.trim()) throw new Error('Missing mail configuration');
 const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  redirect: 'manual',
  headers: {
   Authorization: 'Bearer ' + apiKey.trim(),
   'Content-Type': 'application/json',
   'Idempotency-Key': requestId
  },
  body: JSON.stringify(mail)
 });
 const id = response.ok && (await response.json())?.id;
 if (typeof id !== 'string' || !id.trim()) {
  console.error({event:'resend-failed',status:response.status});
  throw new Error('Mail delivery not accepted');
 }
 return id;
}
