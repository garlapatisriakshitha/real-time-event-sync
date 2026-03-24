const socket = io();
let currentUserEmail = "";
let editEventId = null;

fetch("/check-auth")
.then(res=>res.json())
.then(data=>{
    if(!data.loggedIn) window.location.href="login.html";
    else{
        currentUserEmail = data.email;
        if(!currentUserEmail.endsWith("@sync.com")){
            document.querySelector(".event-form").style.display="none";
        }
    }
});

function logout(){ window.location.href="/logout"; }

function addEvent(){
    const name = document.getElementById("name").value;
    const description = document.getElementById("description").value;
    const status = document.getElementById("status").value;
    const event_date = document.getElementById("event_date").value;
    if(!name||!description||!event_date){ alert("Fill all fields"); return; }
    socket.emit("addEvent",{ name, description, status, event_date });
    document.getElementById("name").value="";
    document.getElementById("description").value="";
    document.getElementById("event_date").value="";
}

socket.on("loadEvents",(events)=>{
    const container = document.getElementById("events");
    container.innerHTML="";
    events.forEach(event=>{
        let buttons="";
        if(currentUserEmail.endsWith("@sync.com")){
            buttons=`
                <button onclick="deleteEvent(${event.id})">Delete</button>
                <button onclick="openEditModal(${event.id},'${event.name}','${event.description}','${event.status}','${event.event_date}')">Edit</button>
            `;
        }
        container.innerHTML+=`
            <div class="event-card">
                <h3>${event.name}</h3>
                <p>${event.description}</p>
                <small>Status: ${event.status}</small><br>
                <small>Date: ${event.event_date}</small><br>
                ${buttons}
            </div>
        `;
    });
});

function deleteEvent(id){ socket.emit("deleteEvent", id); }

function openEditModal(id,name,desc,status,date){
    editEventId=id;
    document.getElementById("editName").value=name;
    document.getElementById("editDescription").value=desc;
    document.getElementById("editStatus").value=status;
    document.getElementById("editDate").value=date;
    document.getElementById("editModal").style.display="flex";
}
function closeModal(){ document.getElementById("editModal").style.display="none"; }
function submitEdit(){
    const name=document.getElementById("editName").value;
    const desc=document.getElementById("editDescription").value;
    const status=document.getElementById("editStatus").value;
    const date=document.getElementById("editDate").value;
    if(!name||!desc||!date){ alert("Fill all fields"); return; }
    socket.emit("editEvent",{ id:editEventId,name,description:desc,status,event_date:date });
    closeModal();
}