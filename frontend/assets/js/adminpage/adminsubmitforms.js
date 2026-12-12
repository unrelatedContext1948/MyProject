/* Admin submit form including :
1. Submit Youtube Link with specified time stamp
2. Submit Ad break (directly added to queue list after converted to audio)
For Backend/integration replace the alert("Track submitted to queue!") with real API POST : URL, starttime endtime, submitted by 
*/

// ––––––– Submit Youtube Link for Admin –––––––––––––––––––––––––––––––––––––––––––––––––––
const adminSubmitTrackForm = document.getElementById("adminSubmitTrackForm");

adminSubmitTrackForm.addEventListener("submit", adminSubmitTrack);

async function adminSubmitTrack(event) {
  event.preventDefault(); //stop the form to refresh the page and go back to the top

  const url = document.getElementById("adminTrackURL").value.trim(); // trim to delete whitespaces
  const startTime = document.getElementById("adminStartTime").value.trim();
  const endTime = document.getElementById("adminEndTime").value.trim();
  const token = localStorage.getItem("token");
  const res = await fetch("/api/queue/submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ VideoURL: url, StartTime: startTime, EndTime: endTime }),
  });

  if (!res.ok) {
    const data = await res.json();
    alert(data.message || "Failed to submit track. Please try again.");
    return;
  } 

  alert("Track submitted to queue!");

  event.target.reset(); // clear the form, so that it can be used for the next submission

}


// –––––– Submit Ad Break for Admin –––––––––––––––––––––––––––––––––––––––––––––––––––––––––––
const submitAdBreakForm = document.getElementById("adminSubmitAdBreakForm");

submitAdBreakForm.addEventListener("submit", adminSubmitAdBreak);

async function adminSubmitAdBreak(event) {
  event.preventDefault();

  const submitBtn = event.target.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  const title = document.getElementById("adBreakTitle").value.trim();
  const text = document.getElementById("adminAdText").value.trim();
  const token = localStorage.getItem("token");
  const username = localStorage.getItem("username");
  const status = localStorage.getItem("status");

  try {
    const res = await fetch("/api/adbreak/submitAdBreak", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ adBreakTitle: title, username, adBreakText: text, status }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(data.message || `Failed to submit ad break (HTTP ${res.status}). Please try again.`);
      return;
    }

    alert(data.message || "Ad Break submitted to queue!");
    event.target.reset();
  } catch (err) {
    console.error("Failed to submit ad break:", err);
    alert("Failed to submit ad break due to a network or server error. Please try again.");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}
