# Research report

What existing training platforms do well, what first and second line support work consists of, and which exam objectives the simulator follows.

## How this research was done, and its limits

- **Access date for every source:** 30 December 2026.
- **Method:** web searches. Most vendor sites could not be opened directly from the build environment, so findings come from the text that search results returned for each page. Nothing was read behind a login or a paywall, and no platform was used hands-on.
- **Added in version 1.1.0:** the facts in the PowerShell, password reset and Azure Backup tickets come from Microsoft Learn, found and read in the same way on 31 December 2026. Each ticket links to its pages.
- **Added in version 1.2.0:** twelve tickets on recent changes and attacks, with the evidence [below](#recent-problems-and-their-evidence).
- **What that means:** statements about a product describe what its public pages, help centre or reviewers say. Where nothing was found, the table says so.
- **Copyright:** design principles were adapted. No questions, labs, screens or code were copied. All 102 scenarios, the company and its employees are original and fictional.

## Recent problems and their evidence

All 90 earlier tickets were searched for ageing products, versions and advice on 31 December 2026. Text messages as a second sign-in step were the only outdated advice found, and were replaced. Twelve problems were missing:

| Problem | Since | Ticket | Source |
|---|---|---|---|
| SMS and voice codes end, passkeys are the default | September 2026, end date 1 February 2027 | IDN-18 | [Microsoft Learn](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-sms-voice-retirement) |
| Domain controllers refuse RC4 | April 2026, final since July 2026 | IDN-19 | [Microsoft Support](https://support.microsoft.com/en-us/topic/how-to-manage-kerberos-kdc-usage-of-rc4-for-service-account-ticket-issuance-changes-related-to-cve-2026-20833-1ebcda33-720a-4da8-93c1-b0496e1910dc) |
| ClickFix: a web page makes the user run a command | 2024, new wave in December 2026 | SEC-10 | [Microsoft Security](https://www.microsoft.com/en-us/security/blog/2026/12/08/clickfix-campaign-targets-crypto-users-with-ai-coding-agent/) |
| Fake IT support in Teams | About 141,000 malicious call attempts in the third quarter of 2026 | SEC-11 | [Microsoft Security](https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/) |
| Device code phishing | Large campaign in April 2026 | SEC-12 | [Microsoft Security](https://www.microsoft.com/en-us/security/blog/2026/04/06/ai-enabled-device-code-phishing-campaign-april-2026/) |
| Scanners can't send mail with a password | Turn of 2026 to 2027 | M365-11 | [Exchange team](https://techcommunity.microsoft.com/blog/exchange/exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835) |
| New Outlook has no COM add-ins | Migration in stages | M365-12 | [Microsoft Learn](https://learn.microsoft.com/en-us/microsoft-365-apps/outlook/get-started/migrate-com-to-web-addins) |
| Copilot shows files that are shared too widely | With each Copilot rollout | M365-13 | [Copilot team](https://techcommunity.microsoft.com/blog/microsoft365copilotblog/mitigate-oversharing-to-govern-microsoft-365-copilot-and-agents/4448744) |
| A monthly update breaks Bluetooth headsets | December 2026, repaired after three days | WIN-17 | [Windows release health](https://learn.microsoft.com/en-us/windows/release-health/resolved-issues-windows-11-25h2) |
| Secure Boot certificates of 2011 expired | June to October 2026 | WIN-18 | [Microsoft Support](https://support.microsoft.com/en-us/topic/secure-boot-certificate-updates-guidance-for-it-professionals-and-organizations-e2b43f9f-b424-42df-bc6a-8476db65ab2f) |
| Windows 10 without updates, TPM switched off | October 2025 | WIN-19 | [Microsoft Learn](https://learn.microsoft.com/en-us/windows/whats-new/extended-security-updates) |
| New Azure networks have no way out | 31 March 2026 | AZ-14 | [Microsoft Learn](https://learn.microsoft.com/en-us/azure/virtual-network/ip-services/default-outbound-access) |

**Does the mix match real desks?** An analysis of 1,069,110 tickets by the vendor ControlUp puts sign-in problems at [up to 53%](https://digitalitnews.com/controlup-finds-sign-in-issues-account-for-up-to-53-of-it-help-desk-tickets/), depending on the organisation. Accounts and sign-in are therefore one of the two largest areas here, with 19 tickets. No free, independent statistic for South Africa was found.

**Limits:** these pages were read through search results. The events in the tickets follow Microsoft's descriptions, but the screens are simplified, and nothing was reproduced on real systems.

## Platforms compared

| Platform | Realism and practice | Feedback and assessment | Limits for a self-funded beginner |
|---|---|---|---|
| **CompTIA CertMaster Labs** [1–4] | Browser-based labs on real equipment and virtual machines, already set up | Gradable assessments with hints, feedback and a score. Labs can be repeated | Paid, one-year licence. One reseller listed $139 for one exam and $278 for both |
| **CompTIA CertMaster Perform**, successor of Learn + Labs. TestOut Pro is the legacy line [5–6] | Live labs, simulations and a sandbox | Live labs are scored on completing the scenario. The sandbox has no tasks or scoring | Paid. No public description of how well LabSim explains a wrong answer was found |
| **ACI Learning Skill Labs**, formerly Practice Labs [7–9] | Virtual machine labs in the browser, now with hardware simulations. HelpDeskPro was launched in January 2026 | Guided tasks. Scoring detail was not found on public pages | Paid, and sold mainly to teams and schools |
| **ServiceDesk Simulator** [10–11] | The closest match: ticket queue, user chats, AI voice calls, Active Directory, remote desktop, server room, mock interviews | Reviewers praise the realism. Trustpilot showed 4.6 from 31 reviews on one regional page and 4.5 from 18 on another | Paid plan for full access. Reviewers mention bugs, outages and price |
| **Microsoft Learn** [12–13] | Free, official reading and exercises | Knowledge checks | The free Azure sandbox is no longer available, according to several Microsoft Q&A answers in 2026. Labs now need your own subscription |
| **Cisco Packet Tracer** [14] | Free network simulator with simulation and physical modes | Activities can be scored automatically | Networks only. No users, tickets or Windows. Needs a free NetAcad account |
| **ServiceNow** and **Jira Service Management** [15–17] | Real tools, not training. They show how real queues work | Not applicable | Too large for a beginner to set up just to practise |

Zendesk also offers a conversation simulator for training agents on its own product [18].

## What was adapted, and what was left out

| Observation | Design decision |
|---|---|
| Labs are strong on technical steps, but the user is usually missing | Every ticket has a person with a deadline, who answers questions and reopens a ticket that was not fixed |
| Scoring task completion rewards clicking through | The environment is a model with a real state. The ticket is resolved when the fault is gone, whichever route was used |
| Hints and repetition are standard in paid labs | Three staged hints per ticket, from a general direction to a specific check. Every ticket can be repeated |
| Sandboxes have no feedback, and labs have fixed steps | Free exploration costs nothing. Only unnecessary *changes* cost points |
| ServiceNow derives priority from impact and urgency, and the field is read-only by default [15] | Learners choose impact and urgency, and the priority follows. They never pick a priority directly |
| Jira groups SLA goals by priority, and calendars pause the clock [16] | Mock shifts have response and resolution targets per priority, and can be paused |
| AI voice calls add realism, but also cost and outages | Conversations are deterministic. No account, server or paid API is needed |

## What support work consists of

- **Tier 1** is the first contact. It logs and prioritises, solves known problems with documented steps, resets accounts, and escalates with good notes. **Tier 2** takes what needs deeper diagnosis, more access, or work across several systems [19–21].
- O*NET's task list for Computer User Support Specialists includes answering questions about software and hardware, installing and repairing equipment, conferring with users and running diagnostics, and entering commands to check that systems work [22].
- CompTIA's troubleshooting method is the base of the simulator's seven steps: identify, gather information, establish a theory, test it, implement the fix, verify, document [23–24].
- Helpdesks are a target. CISA and New Zealand's NCSC describe attackers who call the helpdesk to get passwords and MFA reset [25–26]. That is why identity checks are scored as security, not as politeness.
- Incident handling follows NIST SP 800-61r3 [27], and privacy content follows South Africa's POPIA section 22 fact sheet [28].

## Exam objectives

The simulator refers to objectives at domain level only. It is not an official course for any of these exams.

| Exam | Domains and weights | Status when checked |
|---|---|---|
| A+ 220-1201 [29] | Mobile devices 13, Networking 23, Hardware 25, Virtualization and cloud 11, Hardware and network troubleshooting 28 | Released 25 March 2025 |
| A+ 220-1202 [29] | Operating systems 28, Security 28, Software troubleshooting 23, Operational procedures 21 | Released 25 March 2025 |
| Network+ N10-009 [30] | Concepts 23, Implementation 20, Operations 19, Security 14, Troubleshooting 24 | The first weight came from CompTIA. The other four were confirmed only by third parties |
| AZ-900 [31] | Cloud concepts 25–30, Architecture and services 35–40, Management and governance 30–35 | Skills measured as of 20 July 2026 |
| AZ-104 [32] | Identities and governance 20–25, Storage 15–20, Compute 20–25, Networking 15–20, Monitor and maintain 10–15 | Skills measured as of 17 April 2026 |
| MD-102 [33] | Infrastructure 20–25, Manage devices 25–30, Protect devices 15–20, Applications 15–20, Automation and monitoring 10–15 | Skills measured as of 27 October 2026. The guide is now titled "Managing and Securing Microsoft 365 Endpoints by using Intune" |
| MS-900 [34] | Not used | Retired 31 March 2026. AB-900 is named as its successor in community answers only |

Weights are percentages. Check the official page before you book, because these change.

## Learning science behind the design

| Principle | Where it shows |
|---|---|
| Practice testing and spaced practice rated as high-utility techniques in the review by Dunlosky and colleagues [35] | A recall question before each debrief, and a review queue with growing intervals |
| Certainty-based marking: say how sure you are, and lose more for confident errors [36] | Each theory is marked as a guess, likely or certain. A right guess counts as lucky |
| Feedback helps most when it explains the reason | Every wrong cause explains which fact contradicts it, without naming the answer |

## Product facts in the tickets

Error codes, commands and product behaviour were checked against vendor documentation, mainly Microsoft Learn and Microsoft Support. Each ticket links the page it relies on, and all links are in [`src/content/resources.ts`](src/content/resources.ts). Two separate accuracy reviews then looked for errors. What they found is in [docs/REVIEW.md](docs/REVIEW.md).

## Sources

1. <https://www.comptia.org/en-us/resources/certmaster-training/labs/>
2. <https://help.comptia.org/hc/en-us/articles/14357381302932-What-Is-CompTIA-CertMaster-Labs>
3. <https://solutions.comptia.org/view/126049/55/>
4. <https://www.professormesser.com/220-1200-certmaster-labs/>
5. <https://help.comptia.org/hc/en-us/articles/53418285198996-What-Is-CertMaster-Perform>
6. <https://www.comptia.org/en-us/resources/certmaster-training/perform/>
7. <https://www.acilearning.com/skill-labs/>
8. <https://acilearning.com/blog/aci-learning-skill-labs-now-with-hands-on-it-simulations>
9. <https://www.acilearning.com/news/aci-learning-launches-help-desk-pro-a-purpose-built-training-solution-designed-for-today-s-help-desk-reality/>
10. <https://servicedesk-simulator.com/>
11. <https://ca.trustpilot.com/review/servicedesk-simulator.com>
12. <https://learn.microsoft.com/en-us/answers/questions/6106810/is-microsoft-learn-sandbox-still-available-for-azu>
13. <https://learn.microsoft.com/en-us/answers/questions/6088184/microsoft-learn-sandbox-is-not-available-the-only>
14. <https://www.netacad.com/cisco-packet-tracer>
15. <https://www.servicenow.com/docs/r/it-service-management/incident-management/def-prio-lookup-rules.html>
16. <https://support.atlassian.com/jira-service-management-cloud/docs/use-priority-to-group-slas-early-access-feature/>
17. <https://support.atlassian.com/jira-service-management-cloud/docs/automatically-prioritize-incident-requests/>
18. <https://support.zendesk.com/hc/en-us/articles/8802500946970-Installing-and-using-the-LMS-conversation-simulator-app>
19. <https://www.topdesk.com/en/blog/service-desk-tiers-explained/>
20. <https://blogs.bmc.com/support-levels-level-1-level-2-level-3>
21. <https://blog.invgate.com/tier-2-help-desk>
22. <https://www.onetonline.org/link/summary/15-1232.00>
23. <https://www.comptia.org/en-us/blog/use-a-troubleshooting-methodology-for-more-efficient-it-support/>
24. <https://www.professormesser.com/network-plus/n10-009/n10-009-video/network-troubleshooting-methodology-n10-009/>
25. <https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a>
26. <https://www.ncsc.govt.nz/insights-and-research/insights-reports/quarter-two-cyber-security-insights-2025/attack-on-the-helpdesk/>
27. <https://nvlpubs.nist.gov/nistpubs/specialpublications/nist.sp.800-61r3.pdf>
28. <https://inforegulator.org.za/wp-content/uploads/2025/08/Fact-Sheet-on-security-compromises-2.pdf>
29. <https://www.comptia.org/en-us/certifications/a/core-1-and-2-v15/>
30. <https://www.comptia.org/en-us/certifications/network/>
31. <https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900>
32. <https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104>
33. <https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/md-102>
34. <https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ms-900>
35. <https://www.unb.ca/fredericton/cetl/services/teaching-tips/instructional-methods/effective-learning-techniques.html> (summary of the 2013 review)
36. <https://docs.moodle.org/502/en/Using_certainty-based_marking>
