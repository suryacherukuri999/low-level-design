title: Finding the classes: from a story to boxes
sum: Which nouns become classes, which become fields, enums or nothing at all? A small decision tree and two stories to practise.
words: entities nouns verbs identify classes attributes enum value object relationships cardinality domain model extraction
---
You have the requirements. Now the page is empty, and you must decide: which classes? The old trick is good: mark the **nouns** in the story. The real work comes after that, because most nouns do **not** become classes.

> ex: Packing for a journey|You throw everything you might need on the bed: thirty things. Then you decide. Some go into the suitcase, some into the pocket of a jacket, some stay at home. Nouns are the things on the bed. Classes are only what gets a place in the suitcase.

## Step 1: mark the nouns
> note: The story|**Customers** bring **bicycles** to the **workshop**. For each bicycle the shop opens a **repair order** with one or more **jobs**: **tyre**, **brakes**, **chain**. Each job has a **price** and needs some **time**. A **mechanic** takes the next order from the **waiting list**. When it is ready, the customer gets a **message**. At the **pick-up**, the customer pays. **Members** pay less.

These are fifteen words. Fifteen classes would be a disaster.

## Step 2: ask four questions
::flow The way of a noun
Noun:c@0,0 | fixed list?:p@1.3,0 | only a value?:p@1.3,1 | has data and does something?:p@1.3,2
enum:s@3,0 | field of a class:s@3,1 | class:hl@3,2 | leave it out:x@1.3,3.1
Noun > fixed list?
fixed list? > enum: yes
fixed list? > only a value?: no
only a value? > field of a class: yes
only a value? > has data and does something?: no
has data and does something? > class: yes
has data and does something? > leave it out: no
::

1. **Is it a word from a fixed list?** Tyre, brakes, chain. Nobody invents new ones while the program runs. That is an [enum](enums.html).
2. **Is it only a value?** Price, time, a name. That is a **field** of something else.
3. **Does it have data and do something?** The order has jobs and changes its status. That is a **class**.
4. **None of it?** Leave it out. "Message" is something that we *do*, not something that we keep.

::stack The fifteen words after the four questions
cols: word | becomes | why
{hot} repair order | class | has data, changes, has a life of its own
{hot} workshop | class | the door to the outside: bring, take, pick up
{tcp} job: tyre, brakes, chain | enum `Job` with minutes and price | a fixed list
{plain} price, time | fields of `Job` | only values
{plain} customer | a name, for now | we only need to know whom to call
{plain} bicycle | a text, for now | we never ask the bicycle anything
{plain} waiting list | a queue inside `Workshop` | a data structure, not a thing of the shop
{plain} message | a method call or a listener | something we do
{plain} pick-up | a method | it is a verb in disguise
{warm} mechanic | a name, or a class later | "who repairs what?" was not asked
{warm} member | a rule about the price | becomes a price rule
::

Fifteen words, **two classes, one enum**, and one more thing that was not even in the text: the **status** of the order.

## Things that are not in the text
Some of the most important classes are never mentioned. Look for these four:

::steps Four hidden things
A status | "ready", "takes the next": the order has phases | enum
A record of an event | a rental, a loan, a booking: who, what, from when | class
A rule | "members pay less", "nearest first" | interface
A service | somebody must do the main story | class
::

The **record of an event** is the one that beginners forget. In a library there are books and members. But who has which book until when? That is neither a book nor a member. It is a **loan**.

::uml The class in the middle is an event
Member@0,0 | + name: String
Loan:hl@1.6,0 | - from: Date | - until: Date | + isLate(today): boolean
Copy@3.2,0 | + number: int
Loan 0..* --> 1 Member: borrowed by
Loan 0..* --> 1 Copy: of
::

You find it with the question: *What do I write down when two things meet?* Guest and room: a booking. Car and place: a ticket. Bidder and article: a bid.

## Is it one thing or two?
A second classic mistake: one word means two different things.

::uml One film, many shows
Film@0,0 | + title: String | + minutes: int
Show:hl@1.7,0 | + starts: Time | + hall: int
Seat@3.3,0 | + row: int | + number: int
Film 1 --> 0..* Show: is shown as
Show 1 *--> 1..* Seat: sells
::

- A **film** exists once. The **show** at 8 pm in hall 2 is something else.
- A **book** (title, author) exists once. The library has three **copies** of it.
- A **product** is in the catalogue. In the stock there are 40 **pieces**.

Ask: *Could there be two of them at the same time?* If yes, you need two classes.

## Who does what: the verbs
Now take the verbs. Each becomes a method. The question is only: of which class? Rule: **the one who has the data does the work.**

::cells Verbs look for their owner
row verb: bring, take next, finish, pick up, calculate
row class: Workshop:hot, Workshop:hot, RepairOrder:ok, Workshop:hot, PriceRule:new
note: "Finish" changes the status, and the status lives in the order
::

"The customer brings a bicycle" does *not* mean that the class `Customer` has a method `bring`. The person in the story is the one who **calls** the program. The method belongs to the class that must remember the result: the workshop.

## The lines between the boxes
For each pair ask two questions: *How many?* and *Does one die with the other?*

::uml The workshop, with numbers at the lines
Workshop:hl@0,0 | - orders: Map | + bring(...) | + takeNext()
RepairOrder@1.8,0 | - customer: String | - status: Status
enum Job@3.4,0 | TYRE | BRAKES | CHAIN
enum Status@1.8,1.1 | WAITING | IN_REPAIR | READY | PICKED_UP
Workshop 1 *--> 0..* RepairOrder: owns
RepairOrder --> 1..* Job: has
RepairOrder --> 1 Status
::

No workshop, no orders: that is a composition. The job "tyre" is the same for all orders: a simple arrow. More about the lines: [Which line do I draw?](which-line.html)

## Practise with a second story
> note: Swimming courses|A **pool** offers **courses** for **beginners** and **advanced** swimmers. Each course has a **trainer**, a **day**, and **places** for ten **children**. **Parents** register a child. If the course is full, the child goes on a **waiting list**. If somebody leaves, the next child gets the place and the parents get a **mail**.

Try it for three minutes before you read on. Which classes, which enum, what is hidden?

::stack One good answer
cols: kind | what | why
{hot} Classes | `Course`, `Child`, `Pool` | course has the rule "ten places"
{tcp} Enum | `Level`: BEGINNER, ADVANCED | fixed list
{good} Hidden | `Registration`: child, course, date, status | what we write down when a child meets a course
{plain} Fields | day, places, name of the trainer | only values
{plain} Left out | parents, mail | parents call the program, mail is a listener
::

If you have `Trainer` as a class, that is not wrong. Then say why: "The trainer has several courses, and we want to see their week."

> warn: Two mistakes at the two ends|**Too few:** one class `Workshop` with everything inside. **Too many:** classes `Tyre`, `Price`, `Message`, `Date`. Five to eight classes are right for 45 minutes. If in doubt, leave it out: adding a class later is easy, and you can say so.

> tip: Say your reason, not only the result|"Customer is just a name today. If you want loyalty points later, it becomes a class." One such sentence shows more than three extra boxes.

## The official words
| They say | It means |
| **Entity** | A thing with an id and a life of its own, such as a repair order |
| **Value object** | Only a value, such as a price. Equal ones can replace each other |
| **Attribute** | The official word for a field |
| **Domain model** | The picture of the things in the story and their lines |
| **Relationship, cardinality** | The line between two classes, and how many on each side |
| **Association class** | The class in the middle of two others, such as a loan |

!! Nouns are only the start. Ask: fixed list, only a value, or data with behaviour?
!! Look for hidden things: a status, an event such as a loan, a rule, a service.
!! A method belongs to the class that has the data for it.

?? Which four things can a noun become?
An enum, a field, a class, or nothing at all.
?? What is the class in the middle of a library, besides book and member?
The loan. It is the record of an event: who has which copy until when.
?? How do you find such hidden classes?
Ask what you write down when two things meet: a booking, a ticket, a bid, a loan.
?? The customer brings a bicycle. Why is `bring` not a method of Customer?
The workshop must remember the new order. The method belongs to the class with the data. The customer only calls it.
?? How many classes are good for a 45 minute interview?
About five to eight. Fewer hides everything in one class, more cannot be explained in time.
