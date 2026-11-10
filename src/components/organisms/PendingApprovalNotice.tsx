interface NoticeText {
  heading: string
  message: string
}

const awaitingApproval: NoticeText = {
  heading: 'Awaiting approval',
  message:
    'Your account is awaiting approval from an administrator before you can use the system. Try again later, or contact an administrator to get your email whitelisted.',
}

/** The text per 403 problem title the Backend API's whitelist gate sends. */
const noticesByTitle = new Map<string, NoticeText>(Object.entries({
  'Awaiting approval': awaitingApproval,
  'Access rejected': {
    heading: 'Access rejected',
    message:
      'An administrator rejected your access request. Contact an administrator if you think this is a mistake.',
  },
  'Access revoked': {
    heading: 'Access revoked',
    message: 'An administrator has revoked your access to the system.',
  },
  'Email linked to another account': {
    heading: 'Email linked to another account',
    message:
      'Your email is already linked to another account, so you cannot sign in with this one. Contact an administrator.',
  },
  'Email missing': {
    heading: 'Email missing',
    message: 'Your sign-in did not provide an email address, which the system needs to give you access.',
  },
}))

const noAccess: NoticeText = {
  heading: 'No access',
  message: 'You do not have access to the system. Contact an administrator.',
}

interface PendingApprovalNoticeProps {
  /** The 403's problem title from GET /api/me, or null when there was none (a 404 or no title). */
  deniedTitle: string | null
}

/**
 * Shown by App.tsx instead of the NavBar and page when the account has no access, with why.
 */
export function PendingApprovalNotice({ deniedTitle }: PendingApprovalNoticeProps) {
  const notice = deniedTitle === null ? awaitingApproval : (noticesByTitle.get(deniedTitle) ?? noAccess)
  return (
    <section className="pending-approval">
      <h1>{notice.heading}</h1>
      <p>{notice.message}</p>
    </section>
  )
}
