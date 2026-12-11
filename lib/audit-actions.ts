export const AUDIT_ACTIONS = {
  authLoginSuccess: "auth.login.success",
  authLoginFailure: "auth.login.failure",
  authLogout: "auth.logout",
  userCreate: "user.create",
  userUpdate: "user.update",
  userDeactivate: "user.deactivate",
  userReactivate: "user.reactivate",
  userPasswordReset: "user.password_reset",
  accountPasswordChange: "account.password_change",
  prCreate: "pr.create",
  prUpdate: "pr.update",
  prSoftDelete: "pr.soft_delete",
  prRestore: "pr.restore",
  prBulkImport: "pr.bulk_import",
  prExport: "pr.export",
  reportGenerate: "report.generate",
  reportGenerateFailed: "report.generate_failed",
  reportDelete: "report.delete",
  reportPdfDownload: "report.pdf_download",
  productPriceCreate: "product_price.create",
  productPriceUpdate: "product_price.update",
  productPriceDelete: "product_price.delete",
  auditExport: "audit.export",
} as const;

export const AUDIT_ACTION_NAMES = Object.values(AUDIT_ACTIONS);
export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
