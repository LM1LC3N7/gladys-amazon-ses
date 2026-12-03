// -----------------------------------------------------------------------------
// Every text shown to the user, in English and French. `{name}` placeholders
// are filled by `t`. No text carries a key, an address, a subject or a body.
// -----------------------------------------------------------------------------

export const ALL_TEXTS = {
  // Status (Configuration screen).
  not_configured: {
    en: 'Enter the access key of an IAM user allowed to send with Amazon SES, the region, a verified sender address and the recipients.',
    fr: 'Saisissez la clé d’accès d’un utilisateur IAM autorisé à envoyer avec Amazon SES, la région, une adresse d’expéditeur vérifiée et les destinataires.',
  },
  key_id_missing: {
    en: 'The access key ID is missing.',
    fr: 'L’identifiant de clé d’accès manque.',
  },
  key_id_temporary: {
    en: 'This access key ID is a temporary one (“ASIA”), which needs a session token: create a long-term access key for an IAM user (“AKIA”).',
    fr: 'Cet identifiant de clé d’accès est temporaire (« ASIA ») et demande un jeton de session : créez une clé d’accès à long terme pour un utilisateur IAM (« AKIA »).',
  },
  key_id_invalid: {
    en: 'The access key ID is not valid (it starts with “AKIA” and holds capitals and digits).',
    fr: 'L’identifiant de clé d’accès n’est pas valide (il commence par « AKIA » et contient majuscules et chiffres).',
  },
  secret_missing: {
    en: 'The secret access key is missing.',
    fr: 'La clé d’accès secrète manque.',
  },
  secret_invalid: {
    en: 'The secret access key is not valid (letters, digits, “/” and “+”, 40 characters today).',
    fr: 'La clé d’accès secrète n’est pas valide (lettres, chiffres, « / » et « + », 40 caractères aujourd’hui).',
  },
  region_invalid: {
    en: 'The region is not one of the list.',
    fr: 'La région n’est pas une de la liste.',
  },
  sender_missing: {
    en: 'The sender address is missing.',
    fr: 'L’adresse de l’expéditeur manque.',
  },
  sender_invalid: {
    en: 'The sender address is not a valid e-mail address.',
    fr: 'L’adresse de l’expéditeur n’est pas une adresse e-mail valide.',
  },
  recipients_missing: {
    en: 'Enter at least one recipient address: the scenes only write to the recipients of the configuration.',
    fr: 'Saisissez au moins une adresse de destinataire : les scènes n’écrivent qu’aux destinataires de la configuration.',
  },
  recipients_invalid: {
    en: 'One of the recipients is not a valid e-mail address (separate them with commas).',
    fr: 'Un des destinataires n’est pas une adresse e-mail valide (séparez-les par des virgules).',
  },
  recipients_too_many: {
    en: 'At most 10 recipients.',
    fr: 'Au plus 10 destinataires.',
  },
  limit_invalid: {
    en: 'The daily limit must be a whole number between 1 and 500 e-mails.',
    fr: 'Le plafond journalier doit être un nombre entier de 1 à 500 e-mails.',
  },
  config_unread: {
    en: 'The configuration could not be read from Gladys yet; trying again.',
    fr: 'La configuration n’a pas encore pu être lue depuis Gladys ; nouvel essai en cours.',
  },
  config_changed: {
    en: 'The access key, the region or the sender changed while this e-mail was waiting: nothing was sent.',
    fr: 'La clé d’accès, la région ou l’expéditeur a changé pendant que cet e-mail attendait : rien n’a été envoyé.',
  },
  ready: {
    en: 'Ready ({count} recipients). The key is checked by Amazon SES at the first e-mail or with the Test button.',
    fr: 'Prêt ({count} destinataires). La clé est vérifiée par Amazon SES au premier e-mail ou avec le bouton Tester.',
  },
  not_persisted: {
    en: 'Ready, but the daily counter is not saved (/data unread, read-only or slow): until it is, 2 e-mails per 24 hours at most leave.',
    fr: 'Prêt, mais le compteur journalier n’est pas enregistré (/data non lu, en lecture seule ou lent) : tant qu’il ne l’est pas, 2 e-mails par 24 heures au plus partent.',
  },
  data_unsafe: {
    en: '/data is unread, unreadable or cannot be written, so the daily counter would not survive a restart: only 2 e-mails per 24 hours leave until it works, and nothing was sent.',
    fr: '/data n’est pas lu, est illisible ou ne peut pas être écrit, le compteur journalier ne survivrait donc pas à un redémarrage : seuls 2 e-mails par 24 heures partent tant qu’il ne fonctionne pas, et rien n’a été envoyé.',
  },
  working: {
    en: 'Amazon SES accepted the last e-mail ({count} sent in the last 24 hours, limit {limit}).',
    fr: 'Amazon SES a accepté le dernier e-mail ({count} envoyés dans les dernières 24 heures, plafond {limit}).',
  },
  tested: {
    en: 'Amazon SES accepted the key, the sender and a test e-mail to its mailbox simulator.',
    fr: 'Amazon SES a accepté la clé, l’expéditeur et un e-mail de test vers son simulateur de boîte aux lettres.',
  },
  refused: {
    en: 'Amazon SES refused this access key (unknown key ID, wrong secret, deleted or inactive key). Nothing is sent with it until the key or the region changes or the Test button succeeds.',
    fr: 'Amazon SES a refusé cette clé d’accès (identifiant inconnu, secret erroné, clé supprimée ou désactivée). Plus rien n’est envoyé avec elle tant que la clé ou la région ne change pas ou que le bouton Tester ne réussit pas.',
  },
  denied: {
    en: 'Amazon SES denied the sending ({detail}): the IAM user may lack the “ses:SendEmail” permission for this sender, region or recipient. Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: 'Amazon SES a refusé l’envoi ({detail}) : l’utilisateur IAM n’a peut-être pas l’autorisation « ses:SendEmail » pour cet expéditeur, cette région ou ce destinataire. Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  unverified: {
    en: 'Amazon SES refused the e-mail ({detail}): an address is not verified. Verify the sender (or its domain) in this region; while the account is in the SES sandbox, every recipient must be verified too. Nothing was sent.',
    fr: 'Amazon SES a refusé l’e-mail ({detail}) : une adresse n’est pas vérifiée. Vérifiez l’expéditeur (ou son domaine) dans cette région ; tant que le compte est dans le bac à sable SES, chaque destinataire doit l’être aussi. Rien n’a été envoyé.',
  },
  suspended: {
    en: 'Amazon SES says the sending of this account is paused or suspended ({detail}): see the SES console. Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: 'Amazon SES indique que l’envoi de ce compte est en pause ou suspendu ({detail}) : voyez la console SES. Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  quota: {
    en: 'Amazon SES says a quota of the account is reached ({detail}). Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: 'Amazon SES indique qu’un quota du compte est atteint ({detail}). Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  clock: {
    en: 'Amazon SES found the clock of this computer off by more than 5 minutes ({detail}): set its time (NTP). The next e-mails are dated with the clock of SES. Nothing is sent before {time} (UTC).',
    fr: 'Amazon SES a trouvé l’horloge de cet ordinateur décalée de plus de 5 minutes ({detail}) : réglez son heure (NTP). Les prochains e-mails sont datés avec l’horloge de SES. Rien n’est envoyé avant {time} (UTC).',
  },
  invalid: {
    en: 'Amazon SES refused the e-mail ({detail}): nothing was sent.',
    fr: 'Amazon SES a refusé l’e-mail ({detail}) : rien n’a été envoyé.',
  },
  paused: {
    en: 'Amazon SES asked to slow down or failed (the e-mail may have been sent, it is not sent again): nothing is sent before {time} (UTC).',
    fr: 'Amazon SES a demandé de ralentir ou a échoué (l’e-mail a pu être envoyé, il n’est pas renvoyé) : rien n’est envoyé avant {time} (UTC).',
  },
  timeout: {
    en: 'Amazon SES did not answer in time: the e-mail may have been sent, so it is not sent again.',
    fr: 'Amazon SES n’a pas répondu à temps : l’e-mail a pu être envoyé, il n’est donc pas renvoyé.',
  },
  network: {
    en: 'Amazon SES could not be reached, or the connection was cut (network): the e-mail may have been sent, so it is not sent again.',
    fr: 'Amazon SES est injoignable, ou la connexion a été coupée (réseau) : l’e-mail a pu être envoyé, il n’est donc pas renvoyé.',
  },
  network_not_sent: {
    en: 'Amazon SES could not be reached (network): nothing was sent.',
    fr: 'Amazon SES est injoignable (réseau) : rien n’a été envoyé.',
  },
  unexpected: {
    en: 'Amazon SES sent an unexpected answer (HTTP {status}): the e-mail may have been sent, so it is counted and not sent again.',
    fr: 'Amazon SES a envoyé une réponse inattendue (HTTP {status}) : l’e-mail a pu être envoyé, il est donc compté et pas renvoyé.',
  },
  limit_reached: {
    en: 'The daily limit of {limit} e-mails is reached (one per recipient, last 24 hours): nothing more is sent before {time} (UTC) or a higher limit.',
    fr: 'Le plafond journalier de {limit} e-mails est atteint (un par destinataire, dernières 24 heures) : plus rien n’est envoyé avant {time} (UTC) ou un plafond plus haut.',
  },
  limit_too_low: {
    en: 'This e-mail goes to {count} recipients, more than the daily limit of {limit}: nothing was sent.',
    fr: 'Cet e-mail va à {count} destinataires, plus que le plafond journalier de {limit} : rien n’a été envoyé.',
  },
  busy: {
    en: 'Too many e-mails at once: this one was not sent.',
    fr: 'Trop d’e-mails à la fois : celui-ci n’a pas été envoyé.',
  },
  recipient_not_listed: {
    en: 'The recipient is not one of the recipients of the Amazon SES configuration: nothing was sent.',
    fr: 'Le destinataire n’est pas un des destinataires de la configuration Amazon SES : rien n’a été envoyé.',
  },
  empty_text: {
    en: 'Nothing to send: the text is empty.',
    fr: 'Rien à envoyer : le texte est vide.',
  },
  stopped: {
    en: 'The integration is stopping: nothing was sent.',
    fr: 'L’intégration s’arrête : rien n’a été envoyé.',
  },
  // The Test button.
  test_ok: {
    en: 'Amazon SES accepted the key, the sender {sender} and a test e-mail to its mailbox simulator, in {ms} ms. The simulator delivers nothing; this e-mail is billed like any other and counted in the daily limit. In the SES sandbox, the recipients must be verified too: the first real e-mail tells.',
    fr: 'Amazon SES a accepté la clé, l’expéditeur {sender} et un e-mail de test vers son simulateur de boîte aux lettres, en {ms} ms. Le simulateur ne distribue rien ; cet e-mail est facturé comme un autre et compté dans le plafond journalier. Dans le bac à sable SES, les destinataires doivent aussi être vérifiés : le premier vrai e-mail le dira.',
  },
  test_subject: {
    en: 'Gladys: Amazon SES test',
    fr: 'Gladys : test d’Amazon SES',
  },
  test_text: {
    en: 'Test of the Amazon SES integration of Gladys, sent to the SES mailbox simulator (never delivered).',
    fr: 'Test de l’intégration Amazon SES de Gladys, envoyé au simulateur de boîte aux lettres de SES (jamais distribué).',
  },
};

/** The text of `key` in `lang` ('fr' or English), placeholders filled. */
export function t(key, lang = 'en', vars = {}) {
  const entry = ALL_TEXTS[key] ?? ALL_TEXTS.unexpected;
  const text = lang === 'fr' ? entry.fr : entry.en;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/** Both languages, for setConnectionStatus and the action results. */
export function both(key, vars = {}) {
  return { en: t(key, 'en', vars), fr: t(key, 'fr', vars) };
}

/** One error message for a scene: English, then French. */
export function bilingual(key, vars = {}) {
  return `${t(key, 'en', vars)} / ${t(key, 'fr', vars)}`;
}
