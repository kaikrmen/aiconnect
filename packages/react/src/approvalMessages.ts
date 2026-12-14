// The words of tool approval in the interface modules, in each built in language: the card that asks the visitor to
// approve a call, its step for the visitor's second factor, the card of a call that waits for a second person, how
// each call was settled, and the line of a call the Auto classifier blocked. `{name}` stands for the second person.
// The modules' copy (moduleMessages.ts) holds them, so a site sets its own through `moduleMessages`.

import type { Locale } from './pickerMessages.ts';

export interface ApprovalMessages {
  // The card's heading.
  approvalTitle: string;
  approve: string;
  decline: string;
  // Approves the tool for the rest of the conversation.
  approveKind: string;
  // The name of an action whose tool the site keeps out of `visibleTools` and gives no label.
  approvalAction: string;
  // The settled call's word beside its tool: waiting, approved, declined, not answered in time, not answered before
  // the answer stopped.
  approvalWaiting: string;
  approvalApproved: string;
  approvalDeclined: string;
  approvalExpired: string;
  approvalUnanswered: string;
  // The line of a call the classifier blocked, with its reason under it, and the button that runs it once.
  approvalBlocked: string;
  allowAnyway: string;
  // Shown on the cards once Auto switched to Ask after too many blocks.
  approvalFellBack: string;
  // Shown on the card of a call the model said changes data although its tool is labelled read only.
  approvalReadOnlyClaim: string;
  // The card at the factor's step: its heading, the passkey's button, the code's field and button, and the line while
  // the site checks the factor.
  verifyTitle: string;
  verifyPasskey: string;
  verifyCodeLabel: string;
  verifyCode: string;
  verifyChecking: string;
  // The card of a call handed to a second person: waiting, approved, refused, the visitor's withdrawal and its line.
  cosignWaiting: string;
  cosignApproved: string;
  cosignRefused: string;
  cosignWithdraw: string;
  cosignWithdrawn: string;
}

const en: ApprovalMessages = {
  approvalTitle: 'Approve this action?',
  approve: 'Approve',
  decline: 'Decline',
  approveKind: 'Always approve in this chat',
  approvalAction: 'This action',
  approvalWaiting: 'Waiting for you',
  approvalApproved: 'Approved',
  approvalDeclined: 'Declined',
  approvalExpired: 'Not answered in time',
  approvalUnanswered: 'Not answered',
  approvalBlocked: 'Action blocked',
  allowAnyway: 'Allow anyway',
  approvalFellBack: 'Too many actions were blocked. This chat now asks you before each action.',
  approvalReadOnlyClaim: 'This tool says it only reads, but this call would change data.',
  verifyTitle: 'Confirm this action with your second factor',
  verifyPasskey: 'Confirm with a passkey',
  verifyCodeLabel: 'Code',
  verifyCode: 'Confirm',
  verifyChecking: 'Checking',
  cosignWaiting: 'Waiting for approval by {name}',
  cosignApproved: 'Approved by {name}',
  cosignRefused: 'Refused by {name}',
  cosignWithdraw: 'Withdraw the request',
  cosignWithdrawn: 'Request withdrawn',
};

const fr: ApprovalMessages = {
  approvalTitle: 'Valider cette action ?',
  approve: 'Valider',
  decline: 'Refuser',
  approveKind: 'Toujours valider dans cette conversation',
  approvalAction: 'Cette action',
  approvalWaiting: 'En attente de votre réponse',
  approvalApproved: 'Validée',
  approvalDeclined: 'Refusée',
  approvalExpired: 'Sans réponse à temps',
  approvalUnanswered: 'Sans réponse',
  approvalBlocked: 'Action bloquée',
  allowAnyway: 'Autoriser quand même',
  approvalFellBack: 'Trop d\'actions ont été bloquées. Cette conversation vous demande maintenant votre accord avant '
    + 'chaque action.',
  approvalReadOnlyClaim: 'Cet outil se dit en lecture seule, mais cet appel modifierait des données.',
  verifyTitle: 'Confirmez cette action avec votre second facteur',
  verifyPasskey: 'Confirmer avec une clé d\'accès',
  verifyCodeLabel: 'Code',
  verifyCode: 'Confirmer',
  verifyChecking: 'Vérification en cours',
  cosignWaiting: 'En attente de la validation de {name}',
  cosignApproved: 'Validée par {name}',
  cosignRefused: 'Refusée par {name}',
  cosignWithdraw: 'Retirer la demande',
  cosignWithdrawn: 'Demande retirée',
};

const he: ApprovalMessages = {
  approvalTitle: 'לאשר את הפעולה?',
  approve: 'אישור',
  decline: 'דחייה',
  approveKind: 'לאשר תמיד בשיחה הזו',
  approvalAction: 'הפעולה הזו',
  approvalWaiting: 'ממתין לתשובתך',
  approvalApproved: 'אושר',
  approvalDeclined: 'נדחה',
  approvalExpired: 'לא נענה בזמן',
  approvalUnanswered: 'לא נענה',
  approvalBlocked: 'הפעולה נחסמה',
  allowAnyway: 'לאפשר בכל זאת',
  approvalFellBack: 'יותר מדי פעולות נחסמו. מעכשיו השיחה הזו תבקש את אישורך לפני כל פעולה.',
  approvalReadOnlyClaim: 'הכלי הזה מוצג כקריאה בלבד, אבל הפעולה הזו תשנה נתונים.',
  verifyTitle: 'אישור הפעולה בגורם האימות השני שלך',
  verifyPasskey: 'אישור עם מפתח גישה',
  verifyCodeLabel: 'קוד',
  verifyCode: 'אישור',
  verifyChecking: 'בודק',
  cosignWaiting: 'ממתין לאישור של {name}',
  cosignApproved: 'אושר על ידי {name}',
  cosignRefused: 'נדחה על ידי {name}',
  cosignWithdraw: 'ביטול הבקשה',
  cosignWithdrawn: 'הבקשה בוטלה',
};

const ar: ApprovalMessages = {
  approvalTitle: 'هل توافق على هذا الإجراء؟',
  approve: 'موافقة',
  decline: 'رفض',
  approveKind: 'الموافقة دائمًا في هذه المحادثة',
  approvalAction: 'هذا الإجراء',
  approvalWaiting: 'بانتظار ردك',
  approvalApproved: 'تمت الموافقة',
  approvalDeclined: 'مرفوض',
  approvalExpired: 'لم يتم الرد في الوقت المحدد',
  approvalUnanswered: 'لم يتم الرد',
  approvalBlocked: 'تم حظر الإجراء',
  allowAnyway: 'السماح على أي حال',
  approvalFellBack: 'تم حظر عدد كبير من الإجراءات. ستطلب هذه المحادثة موافقتك الآن قبل كل إجراء.',
  approvalReadOnlyClaim: 'تقول هذه الأداة إنها للقراءة فقط، لكن هذا الإجراء سيغيّر البيانات.',
  verifyTitle: 'أكّد هذا الإجراء بعامل التحقق الثاني',
  verifyPasskey: 'التأكيد بمفتاح المرور',
  verifyCodeLabel: 'الرمز',
  verifyCode: 'تأكيد',
  verifyChecking: 'جارٍ التحقق',
  cosignWaiting: 'بانتظار موافقة {name}',
  cosignApproved: 'وافق عليه {name}',
  cosignRefused: 'رفضه {name}',
  cosignWithdraw: 'سحب الطلب',
  cosignWithdrawn: 'تم سحب الطلب',
};

const zh: ApprovalMessages = {
  approvalTitle: '批准此操作？',
  approve: '批准',
  decline: '拒绝',
  approveKind: '在本次对话中始终批准',
  approvalAction: '此操作',
  approvalWaiting: '等待你的回复',
  approvalApproved: '已批准',
  approvalDeclined: '已拒绝',
  approvalExpired: '未及时回复',
  approvalUnanswered: '未回复',
  approvalBlocked: '操作已被拦截',
  allowAnyway: '仍然允许',
  approvalFellBack: '被拦截的操作过多。此对话现在会在每次操作前征求你的同意。',
  approvalReadOnlyClaim: '此工具声称只读，但这次调用会更改数据。',
  verifyTitle: '请用第二重验证确认此操作',
  verifyPasskey: '使用通行密钥确认',
  verifyCodeLabel: '验证码',
  verifyCode: '确认',
  verifyChecking: '正在验证',
  cosignWaiting: '等待 {name} 批准',
  cosignApproved: '{name} 已批准',
  cosignRefused: '{name} 已拒绝',
  cosignWithdraw: '撤回请求',
  cosignWithdrawn: '请求已撤回',
};

export const builtInApprovalMessages: Record<Locale, ApprovalMessages> = { en, fr, he, ar, zh };
