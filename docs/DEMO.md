# December 14 presentation runbook

## Before presenting

Open the deployed URL or `index.html` locally. Click **데모 초기화** and confirm. Check that the dashboard shows fictional records. Keep a local copy of all five application files as an offline fallback. Use browser zoom around 100% and a laptop width wide enough for the pipeline board.

## 90 second script

1. **Problem (0–15 s):** “샘플 검토와 견적 협의가 여러 메시지에 흩어지면 다음 연락이 누락됩니다.”
2. **Overview (15–30 s):** Show open opportunities, estimated value and due actions. State that all names and numbers are demo data.
3. **Workflow (30–65 s):** Open Pipeline, search `온유`, open the sample deal, move it to Quote, set a next action and save.
4. **Follow-up (65–85 s):** Open Follow-ups and complete that action. Reload to show browser persistence.
5. **Close (85–90 s):** “다음 단계는 팀 권한과 공유 저장소를 붙여 실제 파일럿에서 연락 누락을 측정하는 것입니다.”

## Acceptance checklist

- [ ] Dashboard, pipeline, accounts and follow-ups display without errors.
- [ ] Search and stage filter narrow cards.
- [ ] New deal with required fields saves; negative amount is rejected.
- [ ] Edit and complete actions survive reload on the same browser.
- [ ] Export produces JSON; import restores the demo after confirmation.
- [ ] Demo reset restores original fictional records.
- [ ] Mobile view can reach all five pipeline stages.
- [ ] Switch between Korean, English and Russian; check every view and dialog.
- [ ] Open the Won sample deal, verify its date won and the December monthly report; download the CSV.
- [ ] Open a buyer update on the pipeline; review customs and reported theft, and save a follow-up.
- [ ] The live URL and local fallback both load before the meeting.
