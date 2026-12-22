// DevSuzon contact notifications. Run this web app as the owner.
function doPost(e) {
  const reply = value => ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
  const key = PropertiesService.getScriptProperties().getProperty('PORTFOLIO_KEY');
  if (!key || !e.postData || e.postData.contents.length > 12000) return reply({ok:false});
  const sign = value => Utilities.base64Encode(
    Utilities.computeHmacSha256Signature(value, key, Utilities.Charset.UTF_8));
  const {payload, signature} = JSON.parse(e.postData.contents);
  if (typeof payload !== 'string' || signature !== sign(payload)) return reply({ok:false});
  const data = JSON.parse(payload);
  if (!Number.isFinite(data.time) || Math.abs(Date.now() - data.time) > 300000) return reply({ok:false});

  const receipt = {ok:true, receipt:sign('accepted:' + signature)};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply({ok:false});
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get(data.id)) return reply(receipt);
    const mail = {
      to: __OWNER_EMAIL__,
      name: 'DevSuzon',
      subject: 'DevSuzon notifications connected',
      body: 'Your portfolio can now send new contact form inquiries to this Gmail address.'
    };
    if (!data.test) {
      mail.subject = 'DevSuzon inquiry #' + data.id + ' — ' + data.topic;
      mail.replyTo = data.email;
      mail.body = [
        'Name: ' + data.name,
        'Email: ' + data.email,
        'Topic: ' + data.topic,
        '',
        data.message
      ].join('\n');
    }
    MailApp.sendEmail(mail);
    cache.put(data.id, 'sent', 600);
    return reply(receipt);
  } finally {
    lock.releaseLock();
  }
}
