import {
  pgTable, serial, varchar, text, integer, boolean,
  date, timestamp, index, uniqueIndex, unique, jsonb
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const districts = pgTable("districts", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  codePrefix: varchar("code_prefix", { length: 10 }).notNull().unique(),
  baseUrl: varchar("base_url", { length: 255 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const directCnrAdvocates = pgTable("direct_cnr_advocates", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique()
    .default(sql`gen_random_uuid()`),
  supabaseUserId: varchar("supabase_user_id", { length: 50 }).unique(),
  name: varchar("name", { length: 300 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  barCouncilId: varchar("bar_council_id", { length: 100 }),
  whatsappNumber: varchar("whatsapp_number", { length: 20 }),
  whatsappBriefEnabled: boolean("whatsapp_brief_enabled").notNull().default(false),
  notificationPreferences: jsonb("notification_preferences").notNull().default(
    sql`'{"tomorrowBrief": false, "judgeLeaveAlerts": true, "newOrderDownloaded": false}'::jsonb`
  ),
  apiKey: varchar("api_key", { length: 100 }).unique(),
  geminiStoreId: varchar("gemini_store_id", { length: 255 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_advocate_supabase_user").on(table.supabaseUserId),
  index("idx_advocate_api_key").on(table.apiKey),
]);

export const directCnrCases = pgTable("direct_cnr_cases", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique()
    .default(sql`gen_random_uuid()`),
  advocateId: integer("advocate_id").references(() => directCnrAdvocates.id),
  cnr: varchar("cnr", { length: 50 }).notNull(),
  districtId: integer("district_id").notNull().references(() => districts.id),
  caseType: varchar("case_type", { length: 100 }),
  filingNumber: varchar("filing_number", { length: 100 }),
  filingDate: date("filing_date"),
  registrationNumber: varchar("registration_number", { length: 100 }),
  registrationDate: date("registration_date"),
  petitionerName: text("petitioner_name"),
  petitionerAdvocate: text("petitioner_advocate"),
  respondentName: text("respondent_name"),
  respondentAdvocate: text("respondent_advocate"),
  firstHearingDate: date("first_hearing_date"),
  nextHearingDate: date("next_hearing_date"),
  caseStage: varchar("case_stage", { length: 200 }),
  courtName: varchar("court_name", { length: 300 }),
  judgeName: varchar("judge_name", { length: 300 }),
  caseDetailsExtracted: boolean("case_details_extracted").notNull().default(false),
  initialOrdersDownloaded: boolean("initial_orders_downloaded").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  processingStatus: varchar("processing_status", { length: 50 }).notNull().default("pending"),
  processingStep: varchar("processing_step", { length: 100 }),
  processingError: text("processing_error"),
  processingStartedAt: timestamp("processing_started_at"),
  processingCompletedAt: timestamp("processing_completed_at"),
  actName: text("act_name"),
  caseHistory: jsonb("case_history"),
  processDetails: text("process_details"),
  caseSummary: text("case_summary"),
  summaryGeneratedAt: timestamp("summary_generated_at"),
  lastEcourtsSync: timestamp("last_ecourts_sync"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_direct_cnr_cases_advocate").on(table.advocateId),
  index("idx_direct_cnr_cases_district").on(table.districtId),
  index("idx_direct_cnr_cases_next_hearing").on(table.nextHearingDate),
]);

export const directCnrOrders = pgTable("direct_cnr_orders", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique()
    .default(sql`gen_random_uuid()`),
  caseId: integer("case_id").notNull()
    .references(() => directCnrCases.id, { onDelete: "cascade" }),
  orderNo: integer("order_no").notNull(),
  orderDate: date("order_date").notNull(),
  hearingDate: date("hearing_date"),
  url: text("url").notNull(),
  encodedPayload: text("encoded_payload").notNull(),
  pdfExists: boolean("pdf_exists").notNull().default(false),
  pdfPath: text("pdf_path"),
  pdfSizeBytes: integer("pdf_size_bytes"),
  httpStatusCode: integer("http_status_code"),
  textExtracted: boolean("text_extracted").notNull().default(false),
  retryCount: integer("retry_count").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  errorMessage: text("error_message"),
  discoveredFrom: varchar("discovered_from", { length: 50 }).default("initial_sync"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_direct_cnr_orders_case").on(table.caseId),
  index("idx_direct_cnr_orders_pdf").on(table.pdfExists),
  uniqueIndex("uq_direct_cnr_order").on(table.caseId, table.orderNo, table.orderDate),
]);

export const directCnrPdfTexts = pgTable("direct_cnr_pdf_texts", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull()
    .references(() => directCnrOrders.id, { onDelete: "cascade" }).unique(),
  rawText: text("raw_text").notNull(),
  cleanedText: text("cleaned_text"),
  pageCount: integer("page_count"),
  wordCount: integer("word_count"),
  extractedAt: timestamp("extracted_at").notNull().defaultNow(),
});

export const directCnrJudges = pgTable("direct_cnr_judges", {
  id: serial("id").primaryKey(),
  districtCode: varchar("district_code", { length: 10 }).notNull(),
  serialNumber: varchar("serial_number", { length: 10 }),
  designation: varchar("designation", { length: 200 }).notNull(),
  judgeName: varchar("judge_name", { length: 300 }).notNull(),
  courtNumber: varchar("court_number", { length: 50 }),
  roomNumber: varchar("room_number", { length: 50 }),
  building: varchar("building", { length: 200 }),
  floor: varchar("floor", { length: 50 }),
  source: varchar("source", { length: 20 }).notNull().default("auto_scrape"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_judges_district").on(table.districtCode),
  index("idx_judges_designation").on(table.designation),
  index("idx_judges_serial").on(table.districtCode, table.serialNumber),
  uniqueIndex("uq_judge_district_designation").on(table.districtCode, table.designation),
]);

export const directCnrLeaveRecords = pgTable("direct_cnr_leave_records", {
  id: serial("id").primaryKey(),
  judgeId: integer("judge_id").references(() => directCnrJudges.id),
  districtCode: varchar("district_code", { length: 10 }).notNull(),
  judgeName: varchar("judge_name", { length: 300 }).notNull(),
  leaveFrom: date("leave_from").notNull(),
  leaveTill: date("leave_till").notNull(),
  leaveType: varchar("leave_type", { length: 100 }),
  isHalfDay: boolean("is_half_day").notNull().default(false),
  halfDayType: varchar("half_day_type", { length: 50 }),
  remarks: text("remarks"),
  scrapedAt: timestamp("scraped_at").notNull().defaultNow(),
}, (table) => [
  index("idx_leave_from").on(table.leaveFrom),
  index("idx_leave_till").on(table.leaveTill),
  index("idx_leave_judge").on(table.judgeId),
  index("idx_leave_district_judge").on(table.districtCode, table.judgeName),
  unique("unique_leave_record").on(table.districtCode, table.judgeName, table.leaveFrom, table.leaveTill),
]);

export const directCnrVcLinks = pgTable("direct_cnr_vc_links", {
  id: serial("id").primaryKey(),
  districtCode: varchar("district_code", { length: 10 }).notNull(),
  courtNumber: varchar("court_number", { length: 50 }),
  judgeName: varchar("judge_name", { length: 300 }),
  designation: varchar("designation", { length: 200 }),
  vcLink: text("vc_link").notNull(),
  platform: varchar("platform", { length: 50 }),
  scrapedAt: timestamp("scraped_at").notNull().defaultNow(),
}, (table) => [
  index("idx_vc_district").on(table.districtCode),
  index("idx_vc_court").on(table.courtNumber),
]);

export const directCnrCauseListItems = pgTable("direct_cnr_cause_list_items", {
  id: serial("id").primaryKey(),
  cnr: varchar("cnr", { length: 50 }).notNull(),
  hearingDate: date("hearing_date").notNull(),
  itemNumber: integer("item_number"),
  section: varchar("section", { length: 200 }),
  courtNo: varchar("court_no", { length: 50 }),
  districtCode: varchar("district_code", { length: 10 }).notNull(),
  rawJson: jsonb("raw_json"),
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("uq_cause_list_cnr_date").on(table.cnr, table.hearingDate),
  index("idx_cause_list_district_date").on(table.districtCode, table.hearingDate),
]);

export const freelancerRegistrations = pgTable("freelancer_registrations", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 300 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  mobile: varchar("mobile", { length: 50 }).notNull(),
  address: text("address"),
  enrollmentNumber: varchar("enrollment_number", { length: 100 }),
  presentEmployment: varchar("present_employment", { length: 300 }),
  yearsOfExperience: varchar("years_of_experience", { length: 50 }),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_freelancer_email").on(table.email),
  index("idx_freelancer_mobile").on(table.mobile),
]);

export const dailyQuotes = pgTable("daily_quotes", {
  id: serial("id").primaryKey(),
  quote: text("quote").notNull(),
  author: varchar("author", { length: 200 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  quoteDate: date("quote_date").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const advocateStorageUsage = pgTable("advocate_storage_usage", {
  id: serial("id").primaryKey(),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }).unique(),
  usedBytes: integer("used_bytes").notNull().default(0),
  quotaBytes: integer("quota_bytes").notNull().default(1073741824),
  lastCalculatedAt: timestamp("last_calculated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_storage_advocate").on(table.advocateId),
]);

export const advocateFiles = pgTable("advocate_files", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique()
    .default(sql`gen_random_uuid()`),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }),
  caseId: integer("case_id")
    .references(() => directCnrCases.id, { onDelete: "cascade" }),
  fileName: varchar("file_name", { length: 500 }).notNull(),
  originalName: varchar("original_name", { length: 500 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull(),
  storagePath: text("storage_path").notNull(),
  storageProvider: varchar("storage_provider", { length: 20 }).notNull().default("supabase"),
  fileType: varchar("file_type", { length: 50 }).notNull().default("personal"),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_files_advocate").on(table.advocateId),
  index("idx_files_case").on(table.caseId),
  index("idx_files_type").on(table.fileType),
]);

export const advocatePushTokens = pgTable("advocate_push_tokens", {
  id: serial("id").primaryKey(),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }),
  pushToken: text("push_token").notNull(),
  platform: varchar("platform", { length: 20 }).notNull(),
  deviceId: varchar("device_id", { length: 100 }),
  isActive: boolean("is_active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_push_tokens_advocate").on(table.advocateId),
  uniqueIndex("uq_push_token").on(table.pushToken),
]);

export const advocateNotifications = pgTable("advocate_notifications", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique()
    .default(sql`gen_random_uuid()`),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }),
  caseId: integer("case_id")
    .references(() => directCnrCases.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull(),
  data: text("data"),
  isRead: boolean("is_read").notNull().default(false),
  isPushed: boolean("is_pushed").notNull().default(false),
  pushedAt: timestamp("pushed_at"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_notifications_advocate").on(table.advocateId),
  index("idx_notifications_case").on(table.caseId),
  index("idx_notifications_unread").on(table.advocateId, table.isRead),
  index("idx_notifications_type").on(table.type),
]);

export const adminJudgeMappings = pgTable("admin_judge_mappings", {
  id: serial("id").primaryKey(),
  districtCode: varchar("district_code", { length: 10 }).notNull().unique(),
  districtName: varchar("district_name", { length: 100 }).notNull(),
  courtComplex: varchar("court_complex", { length: 200 }),
  jsonData: jsonb("json_data").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_admin_judge_mappings_district").on(table.districtCode),
]);

export const pendingOrderChecks = pgTable("pending_order_checks", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull()
    .references(() => directCnrCases.id, { onDelete: "cascade" }),
  cnr: varchar("cnr", { length: 50 }).notNull(),
  hearingDate: date("hearing_date").notNull(),
  nextOrderNo: integer("next_order_no").notNull().default(1),
  daysSinceHearing: integer("days_since_hearing").notNull().default(0),
  totalAttempts: integer("total_attempts").notNull().default(0),
  todayAttempts: integer("today_attempts").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  lastAttemptResult: varchar("last_attempt_result", { length: 50 }),
  isCompleted: boolean("is_completed").notNull().default(false),
  orderFoundAt: timestamp("order_found_at"),
  nextScheduledAt: timestamp("next_scheduled_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_pending_order_checks_case").on(table.caseId),
  index("idx_pending_order_checks_completed").on(table.isCompleted),
  index("idx_pending_order_checks_next_scheduled").on(table.nextScheduledAt),
]);

export const chatbotJobs = pgTable("chatbot_jobs", {
  id: serial("id").primaryKey(),
  jobId: varchar("job_id", { length: 50 }).notNull().unique(),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("idx_chatbot_jobs_advocate").on(table.advocateId),
  index("idx_chatbot_jobs_status").on(table.status),
]);

export const chatbotJobFiles = pgTable("chatbot_job_files", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull()
    .references(() => chatbotJobs.id, { onDelete: "cascade" }),
  fileId: integer("file_id").notNull()
    .references(() => advocateFiles.id, { onDelete: "cascade" }),
  ocrText: text("ocr_text"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_chatbot_job_files_job").on(table.jobId),
  index("idx_chatbot_job_files_file").on(table.fileId),
]);

export const chatbotMessages = pgTable("chatbot_messages", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull()
    .references(() => chatbotJobs.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 20 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_chatbot_messages_job").on(table.jobId),
]);

export const judgeLeaveSubs = pgTable("judge_leave_subscriptions", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  districtCode: varchar("district_code", { length: 50 }).notNull(),
  judgeName: varchar("judge_name", { length: 300 }).notNull(),
  email: varchar("email", { length: 255 }),
  whatsappNumber: varchar("whatsapp_number", { length: 15 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_jls_district").on(table.districtCode),
  index("idx_jls_judge").on(table.judgeName),
]);

export const advocateNotificationLog = pgTable("advocate_notification_log", {
  id: serial("id").primaryKey(),
  advocateId: integer("advocate_id").notNull()
    .references(() => directCnrAdvocates.id, { onDelete: "cascade" }),
  caseId: integer("case_id")
    .references(() => directCnrCases.id, { onDelete: "cascade" }),
  notificationType: varchar("notification_type", { length: 50 }).notNull(),
  channel: varchar("channel", { length: 20 }).notNull().default("whatsapp"),
  scheduledDate: date("scheduled_date").notNull(),
  success: boolean("success").notNull().default(false),
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
}, (table) => [
  index("idx_notif_log_advocate").on(table.advocateId),
  index("idx_notif_log_case").on(table.caseId),
  uniqueIndex("uq_notif_log_dedup").on(table.advocateId, table.caseId, table.notificationType, table.scheduledDate),
]);

export const waitlistEntries = pgTable("waitlist_entries", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  whatsappNumber: varchar("whatsapp_number", { length: 20 }),
  emailSent: boolean("email_sent").notNull().default(false),
  whatsappSent: boolean("whatsapp_sent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("idx_waitlist_email").on(table.email),
]);
