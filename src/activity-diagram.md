title: Activity diagrams: the way through a process
sum: Steps, decisions and things that happen at the same time. Better than a plain flowchart, because it can show who does what.
words: uml activity diagram flowchart workflow decision merge fork join parallel swimlane lane guard action initial final node
code: laundry
---
Some tasks are not about objects that talk to each other. They are about a **way**: first this, then that, if something is wrong go back, two things at once. For such a way you draw an **activity diagram**. It looks like a flowchart, but it has two extras: parallel work and lanes that show who does each step.

> ex: Cooking pasta|Put water on. While it gets hot, cut the tomatoes. When **both** are ready, go on. Taste it. Too hard? Two more minutes. A recipe has steps, a decision and two things at the same time. Exactly these three things have signs.

## Five signs
::stack The whole alphabet
cols: Sign | Name | Meaning
{plain} Black dot, dot with a ring | Start and end | One start. One or more ends
{eth} Box with round corners | Action | One step, with a verb: "wash the shirt"
{warm} Diamond | Decision | One way in, several out. Each way has a condition in [ ]
{tcp} Thick bar | Fork and join | Fork: from here in parallel. Join: wait for all
{good} Lane | Who | Everything in this lane is done by this person or part
::

We draw the work of a small laundry, step by step.

## Step 1: one step after the other
::activity The simple way
s:start@0,0 | Take the clothes@1,0 | Wash@2,0 | Call the customer@3,0 | e:end@4,0
s > Take the clothes
Take the clothes > Wash
Wash > Call the customer
Call the customer > e
::

## Step 2: a decision and a loop
After washing, somebody looks for stains. If there is still one, wash again. But not for ever: at most three times.

::activity Two diamonds, and one arrow that goes back
s:start@0,0 | Take the clothes@1,0 | Wash:hl@2,0 | stain?:d@3,0
e:end@0,1 | Write a sorry note:bad@1,1 | 3 times?:d@3,1
Call the customer@2,2
s > Take the clothes
Take the clothes > Wash
Wash > stain?
stain? > 3 times?: [yes]
stain? > Call the customer: [no]
3 times? > Wash: [no]
3 times? > Write a sorry note: [yes]
Write a sorry note > e
Call the customer > e
::

The answer in square brackets on an arrow is called a **guard**: this way is open only if it is true. Two rules: exactly one guard of a diamond must be true, and together they must cover everything. If you write `[more than 3]` and `[less than 3]`, ask yourself what happens at exactly 3. This is where many real bugs live, and the picture shows them.

## Step 3: two things at the same time
While the machine washes the shirt, somebody can repair the lost button of the jacket. Nobody has to wait. The upper bar is the **fork** (from here both ways go on), the lower one is the **join** (wait until both are ready).

::activity A fork and a join
s:start@1,0 | Take the clothes@1,1
f:bar@1,2
Wash the shirt@0,3 | Repair the jacket:new@2,3
j:bar@1,4
Call the customer@1,5 | e:end@1,6
s > Take the clothes
Take the clothes > f
f > Wash the shirt
f > Repair the jacket
Wash the shirt > j
Repair the jacket > j
j > Call the customer
Call the customer > e
::

::lanes What the fork saves
x: 0 min, 20 min, 40 min, 60 min, 80 min
lane One by one :: 0-2 wash:ok; 2-3.5 repair:hot
lane Forked, wash :: 0-2 wash:ok
lane Forked, repair :: 0-1.5 repair:hot; 1.5-2 wait:dim
mark 2: join
::

One by one it takes 70 minutes, in parallel 40: as long as the **slowest** way.

> warn: Diamond and bar are different|After a diamond, **one** way is taken. After a fork bar, **all** ways are taken. At the end a join bar waits for everybody.

## Step 4: lanes, who does it?
::activity Three lanes, three people
lane Customer@0,0
lane Counter@1,1
lane Workshop@2,2
s:start@0,0 | Bring the clothes@0,1 | Write a ticket@1,1 | Wash and iron@2,1
Pay and take@0,3 | Send a message@1,2 | Hang it up@2,2 | e:end@0,4
s > Bring the clothes
Bring the clothes > Write a ticket
Write a ticket > Wash and iron
Wash and iron > Hang it up
Hang it up > Send a message
Send a message > Pay and take
Pay and take > e
::

Every arrow that crosses a lane is a **handover**. In real life, things get lost there. In software, a lane often becomes a class or a service, and every crossing becomes a method call.

## In code
A diamond is an `if`, an arrow back is a loop, a fork is a second thread and a join waits for it.

```java
import java.util.concurrent.*;

class Laundry {
    private final int stainNeeds;                          // washes until the stain is gone
    Laundry(int stainNeeds) { this.stainNeeds = stainNeeds; }

    String washShirt() {
        for (int times = 1; times <= 3; times++) {         // the arrow back
            if (times >= stainNeeds) return "shirt clean after " + times;
        }
        return "shirt still dirty, sorry note";
    }

    String repairJacket() { return "button repaired"; }

    String work() {
        var shirt = CompletableFuture.supplyAsync(this::washShirt);      // fork
        var jacket = CompletableFuture.supplyAsync(this::repairJacket);
        return shirt.join() + ", " + jacket.join() + ", call the customer";   // join
    }
}

System.out.println(new Laundry(2).work());
System.out.println(new Laundry(5).work());
```
```python
from concurrent.futures import ThreadPoolExecutor

class Laundry:
    def __init__(self, stain_needs: int) -> None:
        self._stain_needs = stain_needs  # washes until the stain is gone

    def wash_shirt(self) -> str:
        for times in range(1, 4):  # the arrow back
            if times >= self._stain_needs:
                return f"shirt clean after {times}"
        return "shirt still dirty, sorry note"

    def repair_jacket(self) -> str:
        return "button repaired"

    def work(self) -> str:
        with ThreadPoolExecutor() as pool:  # fork
            shirt = pool.submit(self.wash_shirt)
            jacket = pool.submit(self.repair_jacket)
            return f"{shirt.result()}, {jacket.result()}, call the customer"  # join

print(Laundry(2).work())
print(Laundry(5).work())
```
```text
shirt clean after 2, button repaired, call the customer
shirt still dirty, sorry note, button repaired, call the customer
```

## Which diagram for which question?
::stack Three diagrams about time
cols: Diagram | It answers | Laundry example
{eth} Activity | What is the way, with all branches? | Wash, check, wash again
{good} [Sequence](sequence-diagram.html) | Which object calls which method? | Counter calls `workshop.wash(ticket)`
{warm} [State](state-diagram.html) | In which condition is **one** thing? | A ticket is open, ready or picked up
::

> tip: When to use it|In a coding interview you seldom draw it. It is good when the interviewer describes a **process** with many "if" and "then", for example an order or a refund. Draw it small, find the missing case, and then write the code.

## The official words
| They say | It means |
| **Swimlane** | The usual word for a lane |
| **Workflow** | The whole way from the first to the last step |
| **Initial node, final node** | The black dot, and the dot with a ring |
| **Merge** | Several ways come together again, without waiting for each other |
| **Concurrency** | Several things go on at the same time |

!! An activity diagram shows the way through a process, with decisions and parallel work.
!! After a diamond one way is taken, after a fork all ways.
!! The guards of a diamond must cover every case and never overlap.

?? What is a guard?
The condition in square brackets on an arrow that leaves a diamond.
?? What is the difference between a diamond and a fork bar?
After a diamond exactly one way is taken. After a fork all ways go on at the same time.
?? What does a join do?
It waits until all parallel ways have arrived, then goes on.
?? Washing takes 40 minutes, repairing 30. How long do they take in parallel?
40 minutes, as long as the slowest one.
?? What does an arrow that crosses a lane tell you?
A handover from one person or part to another. In code it is often a method call between two classes.
