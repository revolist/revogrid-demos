# 90-second production planning demo

Open a clean `/production.html` session. Use **Reset demo** if the workspace already has changes.

| Time | Show | Say |
| --- | --- | --- |
| 0–12 s | Open the production timeline. Point to linked operations and the KPI row. | “This is Northline’s production schedule for 50 work orders across 12 machines. The order grid, machine schedule and utilization charts use the same plan.” |
| 12–26 s | Click **Simulate machine breakdown**. Point to the outage banner and affected order value. | “The spindle on CNC 03 is down for 48 hours. Ten operations lose their machine slot, twenty downstream operations are affected, and six customer orders need review.” |
| 26–46 s | Compare **Wait for repair** with the three alternatives. | “Waiting makes six orders late. The delivery-first plan brings that down to two. The overtime option costs less, and the utilization option reduces the peak machine load. The planner shows the trade-offs before you decide.” |
| 46–61 s | Preview **Minimize delivery delays**, click **View timeline**, then **Machine capacity**. | “The linked operations and machine bookings show the proposed change. The live revision stays in place while we review it.” |
| 61–76 s | Click **Back to comparison** and **Approve proposal**. Point to the revision. Show **Change history** or **Roll back to original**. | “Approval updates the whole workspace in one revision. The planner can audit the decision and restore the original plan.” |
| 76–90 s | Open **Embed in your ERP** and **Open embedded example**. | “Here it is inside a branded ERP. Your application supplies orders, routes, shifts and permissions, and receives the approved schedule back.” |

All figures in the tour come from the deterministic demo dataset and are recalculated when the schedule changes.
