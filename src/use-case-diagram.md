title: Use case diagrams: who wants what
sum: Stick figures and ovals that show what a system can do for whom, before anybody thinks about classes.
words: uml use case diagram actor primary secondary system boundary include extend generalization requirements scope oval stick figure
---
Before you design classes, you must know **what the system is for**. A use case diagram answers one question: *who can do what with it?* It says nothing about how it works inside. A person who cannot program must be able to read it.

> ex: The sign in front of a swimming pool|It says: "Swimming, courses, sauna, café". It does not say how the water is cleaned. From the sign alone you know whether this place is right for you.

## Four building blocks
::stack Everything you need
cols: Block | Drawn as | Meaning
{eth} Actor | A stick figure | Somebody or something **outside** that wants something or helps
{good} Use case | An oval with a verb | One thing the actor can get done, such as "Buy a ticket"
{plain} System | A frame with a name | Inside is our work, outside is not
{warm} Line | A plain line | This actor takes part in this use case
::

We draw the app of a swimming pool, step by step.

## Step 1: one actor, one goal
::usecase The smallest use case diagram
Visitor:actor@0,0 | Buy a ticket@1,0
system Pool app@1,0,1,0
Visitor -- Buy a ticket
::

Read it: "A visitor can buy a ticket with the pool app." The oval always starts with a **verb**, and it describes a **goal**. "Type in the card number" is not a goal, it is a small step on the way.

## Step 2: all goals, all actors
Ask two questions again and again: *who else uses it?* and *what else do they want to get done?*

::usecase Everybody who comes to the pool
Visitor:actor@0,0.5 | Lifeguard:actor@0,2
Buy a ticket@1,0 | Book a course@1,1 | Close a lane@1,2
Payment service:actor@2,0.5
system Pool app@1,0,1,2
Visitor -- Buy a ticket
Visitor -- Book a course
Lifeguard -- Close a lane
Buy a ticket -- Payment service
Book a course -- Payment service
::

There are two sorts of actors:

- **Primary actors** want something. They start the action. Usually they stand on the left.
- **Secondary actors** help us. The payment service does not want to swim. Our app calls it. They stand on the right.

An actor is a **role**, not a person. If Cara works as a lifeguard and buys a private ticket on Sunday, Cara is two actors.

## Step 3: shared steps and extras
Two dotted arrows exist. People mix them up, so here is a simple rule.

::usecase Always and sometimes
Visitor:actor@0,0.5
Buy a ticket@1,0 | Book a course@1,1
Pay:ok@2,0.5 | Use a voucher:new@3,0.5
system Pool app@1,0,3,1
Visitor -- Buy a ticket
Visitor -- Book a course
Buy a ticket ..> Pay: «include»
Book a course ..> Pay: «include»
Use a voucher ..> Pay: «extend»
::

::stack Include or extend?
cols: | «include» | «extend»
{eth} Meaning | It **always** happens as a part | It **sometimes** happens as an extra
{good} Arrow | From the big one to the part | From the extra to the big one
{warm} Example | Buying always includes paying | A voucher sometimes extends paying
{plain} Without it | The big one is not complete | The big one still works
::

There is a third arrow, the triangle of inheritance. "A member is a visitor, and can also book lanes":

::usecase A member can do everything a visitor can
Visitor:actor@0,0 | Member:actor@0,1
Buy a ticket@1,0 | Reserve a lane@1,1
system Pool app@1,0,1,1
Visitor -- Buy a ticket
Member -- Reserve a lane
Member --|> Visitor
::

## What the frame is good for
The frame is the most useful part in an interview. It says what you build and, even more important, what you do **not** build.

::flow In the frame, or outside?
zone we build this@1,0,1,2
Visitor:c@0,1
Tickets:s@1,0 | Courses:s@1,1 | Lanes:s@1,2
Payment company:x@2,0 | Door hardware:x@2,1 | Newsletter:x@2,2
Visitor > Courses
Tickets ~> Payment company: only call it
Courses ~> Door hardware: not ours
Lanes ~> Newsletter: not today
::

> tip: Say it|"Payment is done by an outside company, I only call it. The newsletter is out of scope for today. Is that okay?" With this sentence you save ten minutes of design.

## From ovals to code
Every oval becomes at least one public method. Every actor tells you who calls it.

::tables The way from the goal to the method
[from goals to methods] Use case, Who calls, Method
Buy a ticket, Visitor, buyTicket(day): Ticket
Book a course, Visitor, book(course): Booking
Close a lane, Lifeguard, close(lane)
Pay, our own code, pay(cents)
::

The secondary actor "Payment service" becomes an **interface** in your code. You will replace it by a fake one in the test. So this little stick figure already shows you a place for [dependency inversion](dip.html).

## Common mistakes
- **Steps instead of goals.** "Open page", "press button", "type name" are not use cases.
- **Technical ovals.** "Save in database" is not something a visitor wants.
- **An order of time.** The diagram does not say what comes first. For this there are [activity diagrams](activity-diagram.html).
- **Thirty ovals.** Then nobody reads it. Take the five or six that matter.

## In an interview
You will rarely be asked to draw this diagram. But its **content** is the first five minutes of every design question. A list does the same job:

::steps Two minutes, a list instead of a drawing
Who uses it? | Visitor, lifeguard | actors
What do they want to get done? | Buy ticket, book course, close lane | use cases
Who helps from outside? | Payment company | interface
What do we leave out? | Newsletter, door hardware | frame
::

## The official words
| They say | It means |
| **System boundary** | The frame: inside is our work, outside is not |
| **Functional requirement** | What it must do: "a visitor can buy a ticket" |
| **Non-functional requirement** | How well it must work: speed, safety, number of users |
| **Generalization** | The triangle: a member can do everything that a visitor can |
| **User story** | The same goal as a sentence: "As a visitor I want to ..." |

!! A use case diagram shows who can do what. It never shows how.
!! Every oval is a goal with a verb, not a small step.
!! Include means always, extend means sometimes.

?? What does an actor stand for: a person or a role?
A role. One person can be two actors, and an outside system can also be an actor.
?? "Type in the card number": is this a use case?
No. It is a small step. The goal behind it is "Buy a ticket".
?? What is the difference between include and extend?
Include always happens as a part of the big use case. Extend is an extra that happens only sometimes.
?? What does the frame tell the reader?
What we build. Everything outside of it is not our work, although we may call it.
?? How do use cases help you to find methods?
Each goal becomes at least one public method, and the actor tells you who calls it.
