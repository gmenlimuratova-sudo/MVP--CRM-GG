# Business requirements document

**Product:** BiDiBi Sales CRM  
**Version:** Demo 1.0 · 2026-12-12  
**Decision date:** 2026-12-14 presentation

## 1. Business problem

In B2B skincare sales, inquiry, sample review, quotation and follow-up details can be scattered across messages and spreadsheets. The immediate need is to show who owns each opportunity, its current stage, and the next promised action. The December 14 presentation should demonstrate this workflow with fictional data.

## 2. Objectives

1. Show all active opportunities and overdue actions in one view.
2. Make a deal's stage and next action editable in under one minute during the demo.
3. Give the founder a credible, specific plan to move from a browser demo to a controlled team pilot.

## 3. Stakeholders

Founder/presenter owns the decision and demo. Sales staff will be pilot users. An operations lead will check data quality. A technical owner will approve security and deployment before real customer data is used.

## 4. Business requirements

| ID | Requirement | Priority | Demo evidence |
| --- | --- | --- | --- |
| BR-01 | See pipeline count and estimated value | Must | Dashboard and board |
| BR-02 | Record company, contact, owner and deal stage | Must | Create/edit form |
| BR-03 | Record a next action and due date | Must | Deal form and task queue |
| BR-04 | Identify overdue unfinished follow-ups | Must | Queue indicator |
| BR-05 | Find an opportunity by company, contact or title | Must | Search |
| BR-06 | Reset to fictional demo records | Must | Reset action |
| BR-07 | Share data among authorized staff | Later | Pilot release |
| BR-08 | Link consultations, orders and messages | Later | Integration release |
| BR-09 | Review won opportunity value by month and owner | Must | Monthly CRM report and CSV |
| BR-10 | Track buyer-reported delivery outcomes and problems with follow-up | Must | Buyer update on pipeline cards |
| BR-11 | Present every interface function in Korean, English, and Russian | Must | Language switcher across all views and dialogs |

## 5. Success criteria

For the presentation: complete the scripted create/edit/complete flow without an error, then reload and observe the changes. For a later 2–4 week pilot: measure the fraction of open deals with a dated next action, overdue action count, and elapsed time from inquiry to quote. Baselines and targets require pilot observation; the demo figures are fictional.

## 6. Boundaries and assumptions

All displayed companies, people, amounts and activity are fictional. Amounts are estimated opportunity values, not booked revenue, invoiced sums, or payment data. Buyer delivery reports record what the buyer says and do not verify a carrier event. The demo does not authorize storage of real customer contact information. A team CRM needs identity, role permissions, tenant isolation, database backup, audit history, retention and consent decisions before live use.

## 7. Risks and decisions

Browser storage can be cleared or remain on a shared presentation device. Export a copy only if the records are fictional. A public Vercel URL exposes the demo UI to anyone who has the link unless deployment protection is configured. The repository currently visible on GitHub is public. No claim is made that NAVER WORKS application source is public or incorporated.
