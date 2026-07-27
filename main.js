const comT = document.getElementById("com-div")
const IncomT = document.getElementById("in-com-div")
const inputDiv = document.getElementById("input-div")
const input = document.getElementById("input")
const inputBtn = document.getElementById("inputBtn")
const tasksDiv = document.getElementById("tasks-div")
const x = document.getElementById("x");


const Tasks = [];
inputBtn.addEventListener("click" , inputBtnFunction)   


function inputBtnFunction() {
    Tasks.push({
        text: input.value,
        completed: false,
        id:Date.now()
    });
    RenderTasks();
}
function RenderTasks() {

    let completed = Tasks.filter(task => task.completed)
    let inComplete = Tasks.filter(task => !task.completed)

    tasksDiv.innerHTML = Tasks.map((task,index) => 
        `<div class= "mapDiv">
    <button id="incomplete" onClick="incompleteTask(${index})">inCompleted</button>
    <h3 style="color:white;font-family: cursive;">${task.text}</h3>
    <div class="eachtask">
    <button id="completed" onClick="completeTask(${index})">completed</button>
        <button id="x" onclick="deletBtnF(${index})">x</button>
        </div>
        </div>`
    ).join("")
    
 IncomT.innerHTML = inComplete.map((task,index) => 
        `
 <div class= "in">
 <h3 style="color:white;font-family: cursive;">${task.text}</h3> 
 <button id="xI" onclick="deleteBtn(${task.id})">x</button>
 </div>
   `  
).join("")
comT.innerHTML = completed.map((task,index) => 
       `
<div class= "com">
<h3 style="color:white;font-family: cursive;">${task.text}</h3>
<button id="xC" onclick="deleteBtn(${task.id})">x</button>
</div>
       `
   ).join("")

}
function completeTask(index) {

 Tasks[index].completed = true;

 RenderTasks();

}

function incompleteTask(index) {

 Tasks[index].completed = false;

 RenderTasks();

}

function deleteBtn(id) {
    const index = Tasks.findIndex(task => task.id===id);
    Tasks.splice(index, 1);
    RenderTasks();
}


