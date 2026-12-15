# BYES staff desk guides

Use your assigned Google account at `/admin/` and complete the authenticator check. On a phone, use **Dashboard section** to switch desks. Keep private previews inside the dashboard. When a save or decision is interrupted, reopen the record and check its latest status before repeating the action.

## Super Admin

- **Access.** In **Staff roles**, verify the person's Google account UUID independently. Select the exact role, record the reason and read the account and role in the confirmation. Check the resulting assignment. Event-day officers need an explicit Check-in Officer assignment.
- **Event settings.** Compare capacity, team limits, fees and the exact PKT cutoff with the organizer's approved values. Registration is open. Changing access is a separate operation. If a version is stale, reload and compare before saving.
- **Bank instructions and announcements.** Independently verify beneficiary, bank and IBAN with finance. For announcements, save a draft, preview the intended audience and confirm the publication. Leaders can see published notices in their portal.
- **Statistics.** Named people include drafts. Planned team size includes empty places. Reservations and payment confirmations describe different stages. Use the metric appropriate to the question.
- **Test deletion.** Use only for an identified synthetic registration. Check the registration ID and any financial history, enter the exact confirmation ID, supply a reason and confirm the test-only statement. Check the completion message for pending private-file cleanup. Refer any genuine application or possible refund to the organizer.
- **Account trouble.** Contact the named recovery custodian through the organizer's verified channel. Keep authenticator secrets and recovery codes private.

## Solo observers

Send observers to [the guest registration form](https://www.balochistanyes.site/registration/?type=observer). The fee is PKR 2,000. The form accepts one registration per email address. A repeat submission leaves the original details intact. Observer registrations follow the same deadline as team applications and are separate from team seat counts.

Observers enter their full name, email, phone and date of birth, choose CNIC, passport or B-form and upload a clear photo of that document. Institution is optional. Registration Officers and Super Admins can choose **View identity details** for an individual record. Check the photo against the entered details. Access is logged and the details hide after one minute or when switching tabs. Keep photos in the portal.

For an observer who registered before the new fields were added, **View identity details** shows a private one-use link. Copy the link and send it only to that observer’s registered email before registration closes. They enter that same email and the missing details. The original payment status, contact details and pass remain unchanged. Never request ID photos by email.

Include observer ID photos in the eligibility image cleanup 30 days after appeals conclude. The database administrator can clear `photo_ciphertext` for the applicable edition independently of registration and payment records. This cleanup is manual.

1. Registration Officers open **Observers** and select **Awaiting payment**. Click the observer’s email address to open a draft with their observer ID. Include the approved bank instructions and ask the observer to quote the ID when identifying their transfer. Avoid requesting receipt images by email.
2. Finance Officers find the ID in **Observers** and select **Verify payment**. Check the credit against bank records and enter its reference and amount. Only confirm a matching PKR 2,000 credit.
3. Registration Officers select **Ready to email**, download the PDF, check the name and ID, then attach it to an email to that observer. Choose **Mark as emailed** after sending. This button records the action. It does not send an email. Super Admins can perform both roles.
4. At **Check-in**, scan the PDF or use **Look up ID** with the full `OBS-` code. Check the displayed name and record attendance once. Observer passes do not require a team ID card.

## Registration Officer

1. Open **Applications** or **Review queue**. Search for the code or team, expand filters as needed and check the state. Claim a team when taking responsibility for leader outreach. The claim coordinates contact.
2. Open the full roster. Match each named participant, date of birth and saved identity evidence. Preview, zoom or rotate inside the dashboard. A pending or unreadable upload needs follow-up.
3. Approve eligible participants individually. For corrections, select each affected person, give a specific reason, then dispatch the collected requests and confirm. Check that the leader's portal will identify everyone who needs to respond.
4. Approve the team only after the roster is eligible. Early draft rejection requires saved evidence establishing ineligibility. Read the named reason and whole-team consequence before confirming. Leave incomplete drafts available to finish.
5. If you are the applicant, hand the decision to an independent reviewer. If another officer has changed the case, reopen it. Coordinate outreach with the current claimant.

## Finance Officer

1. Use **Applications**, **My claimed teams** or **Finance** to find the team's receipt. Match the registration ID, locked team total and transfer details. Check the visible eligibility and payment history.
2. Compare the receipt with the actual bank credit. Verify the amount and bank reference independently. A receipt image alone does not establish payment.
3. Enter the verified amount and reference, review the selected team and confirm the decision. For a discrepancy, request a correction with the exact issue. Reopen the record to verify the new status.
4. If a reference is already verified, pause and reconcile the original transaction. Never modify a reference to bypass the duplicate check. Escalate unidentified credits, exceptional refunds and self-review to the designated finance lead. Keep bank statements out of shared chat.

## Academics Manager

1. Open **Study resources**. Choose Investomania, Marketing Madness or CartCraft, then the resource type. Enter an HTTPS link or upload a PDF up to 5 MiB. Save the draft.
2. Review the link or download the saved PDF. Publish only the organizer-approved version. Check its competition on the public page. Unpublish to withdraw it. Editing a published entry returns it to draft.
3. In **Itinerary**, enter the approved session, date, start time in PKT and session type. Save, review and publish. Check its public date and ordering.
4. If the file transfer fails, the draft may already exist. Reopen it and retry the file before publishing. After a stale edit, refresh and review the latest entry. Replaced private files can still consume storage. Refer any cleanup decision to the organizer.

## Check-in Officer

1. In **Check-in**, allow camera access and centre the pass QR. If the camera fails, enter the registration ID. Team or participant name search opens the matching roster for verification.
2. Check registration and verified payment, then match the person to the roster. An invalid pass or unconfirmed payment needs desk-lead review.
3. Record the individual arrival. Read the updated row before confirming ID card collection and handing over the card. A teammate's arrival does not check in the rest of the team.
4. On connection loss or a duplicate-action message, use **Retry lookup** and check the current timestamps. Never hand out another card solely because the first request timed out.
5. The overview refreshes every 15 seconds while visible. Filter for absent, partial or fully checked-in teams. Attendance and card CSV exports cover the eligible roster across filters and create audit entries. Share exports only with authorized operations staff.
