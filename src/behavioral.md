title: Working together: who decides, who tells, who is next
sum: Ten patterns for the conversation between objects, sorted by the question they answer.
words: behavioural patterns behavioral patterns strategy observer iterator command state template method chain of responsibility visitor mediator memento difference which one
code: button
---
The behavioural patterns are about **conversations**: who decides something, who tells whom, who may answer first. This family is the biggest one, and three of its members (strategy, observer, state) are the most useful patterns in interviews. This page sorts them, so that you see ten small answers instead of ten strange names.

> ex: A restaurant evening|The cook chooses a recipe (strategy). A waiter writes your order on paper (command). A bell tells all waiters that food is ready (observer). A complaint goes from waiter to manager to owner until somebody can solve it (chain of responsibility). Same place, different kinds of working together.

## Ten questions
::stack The family, sorted by question
cols: Pattern | The question | One word to remember
{good} [Strategy](strategy.html) | Which **rule** do we use now? | choose
{good} [State](state.html) | What does this button do **in this moment**? | condition
{good} [Observer](observer.html) | Who wants to **know** that something happened? | sign up
{tcp} [Command](command.html) | How do I **keep, repeat or undo** an order? | order on paper
{tcp} [Chain of responsibility](chain-of-responsibility.html) | Who in the row can **handle** it? | next, please
{tcp} [Template method](template-method.html) | Same order of steps, **one step** differs | recipe with a gap
{warm} [Iterator](iterator.html) | How do I walk through it **without seeing inside**? | next
{warm} [Mediator](mediator.html) | Many talk to many. Who **coordinates**? | control tower
{warm} [Memento](memento.html) | How do I **go back** to yesterday? | save point
{plain} [Visitor](visitor.html) | New **work** for a fixed set of classes | guest with a task
::

The three green ones first. Then the blue ones. The rest you should recognise, but you will write them seldom.

## Who decides?
Three patterns replace a long `if`, but each time somebody else decides.

::flow The same if-chain, three ways out
if-chain:x@0,1
Strategy:ok@1.6,0 | State:ok@1.6,1 | Chain:ok@1.6,2
the caller chooses:p@3.2,0 | the object itself changes:p@3.2,1 | the row finds somebody:p@3.2,2
if-chain > Strategy: which rule?
if-chain > State: which moment?
if-chain > Chain: who can?
Strategy > the caller chooses
State > the object itself changes
Chain > the row finds somebody
::

- **Strategy**: "Sort by price, please." Somebody from outside hands in the rule.
- **State**: a machine has coins in it now, so the button gives a drink. Nobody chose this. It *became* so.
- **Chain**: a comment passes a row of checks. The first one that finds a problem stops it.

## Who tells whom?
::flow Observer and mediator
zone Observer: one tells many@0,0,1.2,2
zone Mediator: all through one@2.4,0,3.6,2
Sensor:hl@0,1 | Phone:s@1.2,0 | Pump:s@1.2,1 | Diary:s@1.2,2
Lamp:s@2.4,0 | Hub:hl@3.6,1 | Blinds:s@3.6,0 | Door:s@2.4,2 | Heating:s@3.6,2
Sensor > Phone
Sensor > Pump
Sensor > Diary
Lamp > Hub
Hub > Blinds
Door > Hub
Hub > Heating
::

With an **observer**, the sender does not know what the others do with the news. With a **mediator**, one object knows exactly what should happen next and tells the others.

## Things made out of actions and moments
Normally a method call is gone after it ran. Two patterns make it into an object that you can keep:

::cells Keep the actions, or keep the pictures?
row Command: forward 10:cool, turn left:cool, forward 5:cool
row Memento: picture 0:warm, picture 1:warm, picture 2:warm, picture 3:warm
note: command = a list of orders, undo each one. Memento = a list of saved states, load one
::

## A small taste: one button, two patterns
One coffee button. The **recipe** is a strategy (you choose it), what the button does right now is a **state** (it depends on the moment):

```java
interface Recipe { String brew(); }                       // strategy

class CoffeeMachine {
    private enum Mode { READY, BUSY }                     // state
    private Mode mode = Mode.READY;
    private final Recipe recipe;
    CoffeeMachine(Recipe recipe) { this.recipe = recipe; }

    String press() {
        return switch (mode) {
            case READY -> { mode = Mode.BUSY; yield "start: " + recipe.brew(); }
            case BUSY -> "please wait";
        };
    }
    void finished() { mode = Mode.READY; }
}

CoffeeMachine m = new CoffeeMachine(() -> "30 ml, strong");
System.out.println(m.press());
System.out.println(m.press());
m.finished();
System.out.println(m.press());
```
```python
from collections.abc import Callable
from enum import Enum, auto

class Mode(Enum):  # state
    READY = auto()
    BUSY = auto()

class CoffeeMachine:
    def __init__(self, recipe: Callable[[], str]) -> None:  # strategy
        self._recipe = recipe
        self._mode = Mode.READY

    def press(self) -> str:
        if self._mode is Mode.READY:
            self._mode = Mode.BUSY
            return f"start: {self._recipe()}"
        return "please wait"

    def finished(self) -> None:
        self._mode = Mode.READY

m = CoffeeMachine(lambda: "30 ml, strong")
print(m.press())
print(m.press())
m.finished()
print(m.press())
```
```text
start: 30 ml, strong
please wait
start: 30 ml, strong
```

::state The same button, two meanings
s:start@0,0 | READY:ok@1,0 | BUSY:hl@2.6,0
s > READY
READY > BUSY: press / brew
BUSY > BUSY: press / "please wait"
BUSY > READY: finished
::

## Which one do I need?
::steps Listen to the words of the task
"Sometimes A, sometimes B" | A rule can be exchanged | Strategy
"When it is ... then it must not ..." | Behaviour depends on the moment | State
"Everybody should be informed" | One event, many listeners | Observer
"Undo", "again", "later", "queue" | Orders as objects | Command
"First check this, then that" | A row of checks | Chain
"Always the same steps, but" | One step differs | Template method
::

These sentences are said by interviewers. If you hear one of them, write down the name of the pattern in the corner of your board, and use it if it really makes the code simpler.

> tip: Where they appear in design questions|Strategy: prices, sorting, matching a driver. State: vending machine, elevator, order. Observer: notifications, scores, stock prices. Command: undo in an editor, tasks in a scheduler. Chain: log levels, checks of a request.

## The official words
| They say | It means |
| **Collaboration** | How objects work together to get one job done |
| **Decoupling** | The sender does not need to know who reacts |
| **Encapsulate what varies** | Put the part that changes behind an interface |
| **Control flow** | In which order the steps run, and who decides it |

!! Behavioural patterns describe who decides, who tells whom and who is next.
!! Strategy is chosen from outside, state changes from inside, a chain searches for somebody.
!! I listen to the words of the task: sometimes, when, everybody, undo, first check.

?? Which three behavioural patterns are the most useful in interviews?
Strategy, observer and state.
?? Strategy and state both replace an if-chain. What is the difference?
A strategy is chosen by the caller. A state changes by itself when something happens.
?? What is the difference between observer and mediator?
An observer event goes to all who signed up, and the sender does not care what they do. A mediator knows what should happen and coordinates the others.
?? The task says "the user can undo the last step". Which patterns come to your mind?
Command, which knows how to undo itself, or memento, which loads a saved state.
?? Which pattern hides behind "always the same steps, but step 2 is different"?
The template method.
