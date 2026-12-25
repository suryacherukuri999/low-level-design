title: Coupling and cohesion
sum: Two simple questions that judge every design: do the things inside a class belong together, and how tightly does it hold on to others?
words: coupling cohesion low coupling high cohesion loose tight dependency lcom god class module quality afferent efferent content common control data coupling
code: drawer islands islands tight loose
---
Two words judge almost every design. **Cohesion** looks *inside* one class: do its parts belong together? **Coupling** looks *between* classes: how tightly do they hold on to each other? You want **high cohesion** and **low coupling**.

> ex: The kitchen drawer|A cutlery tray holds forks, knives and spoons: everything in it is for eating (high cohesion). The junk drawer holds batteries, a candle, a key and old menus: nothing belongs together (low cohesion). And if your drawer is glued to the neighbour's drawer, you cannot open one without the other (high coupling).

::cells The goal in one picture
row Bad: Drawer A, tangled:hot, tangled:hot, Drawer B
row Good: Drawer A:ok, one thin line, Drawer B:ok
note: much going on inside each part, little going on between them
::

## Cohesion: do the parts belong together?
Look at this class of a gym. Its name already says that nobody knew where to put things.

```java
class GymHelper {
    static double bmi(double kilos, double metres) { return kilos / (metres * metres); }
    static String doorText(String name) { return "Welcome, " + name + "!"; }
    static int feeCents(int months) { return months * 2500; }
    static boolean goodPassword(String p) { return p.length() >= 8; }
}

System.out.println(GymHelper.doorText("Eve") + " " + GymHelper.feeCents(3));
```
```python
class GymHelper:
    @staticmethod
    def bmi(kilos: float, metres: float) -> float:
        return kilos / (metres * metres)

    @staticmethod
    def door_text(name: str) -> str:
        return f"Welcome, {name}!"

    @staticmethod
    def fee_cents(months: int) -> int:
        return months * 2500

    @staticmethod
    def good_password(p: str) -> bool:
        return len(p) >= 8

print(GymHelper.door_text("Eve"), GymHelper.fee_cents(3))
```
```text
Welcome, Eve! 7500
```

Health, greeting, money and security in one drawer. Who changes the fee must open the class with the password rule.

### A test you can draw in one minute
Write the fields on top, the methods on the left, and mark who uses what. If two separate islands appear, there are two classes in one.

```java
class Trainer {
    private final String name;
    private final int hourlyCents;
    private int heartRate = 70;
    private int steps = 0;

    Trainer(String name, int hourlyCents) {
        this.name = name;
        this.hourlyCents = hourlyCents;
    }

    String label() { return name + ", " + hourlyCents + " cents an hour"; }
    int pay(int hours) { return hours * hourlyCents; }
    void walk(int more) { steps += more; heartRate = Math.min(180, 70 + steps / 100); }
    boolean needsBreak() { return heartRate > 150 || steps > 20000; }
}
```
```python
class Trainer:
    def __init__(self, name: str, hourly_cents: int) -> None:
        self._name = name
        self._hourly_cents = hourly_cents
        self._heart_rate = 70
        self._steps = 0

    def label(self) -> str:
        return f"{self._name}, {self._hourly_cents} cents an hour"

    def pay(self, hours: int) -> int:
        return hours * self._hourly_cents

    def walk(self, more: int) -> None:
        self._steps += more
        self._heart_rate = min(180, 70 + self._steps // 100)

    def needs_break(self) -> bool:
        return self._heart_rate > 150 or self._steps > 20000
```

::cells Who uses which field? Two islands appear
row Field: name, hourlyCents, heartRate, steps
row label(): uses:ok, uses:ok, :gap, :gap
row pay(): :gap, uses:ok, :gap, :gap
row walk(): :gap, :gap, uses:new, uses:new
row needsBreak(): :gap, :gap, uses:new, uses:new
note: green and violet never touch. So this is a contract and a fitness watch in one class
::

```java
Trainer dev = new Trainer("Dev", 3000);
dev.walk(9000);
System.out.println(dev.pay(4) + " " + (dev.needsBreak() ? "break" : "go on"));
```
```python
dev = Trainer("Dev", 3000)
dev.walk(9000)
print(dev.pay(4), "break" if dev.needs_break() else "go on")
```
```text
12000 break
```

::uml Cut along the islands
Trainer:hl@0.5,0 | - contract: Contract | - watch: FitnessWatch
Contract:ok@0,1 | - name: String | - hourlyCents: int | + label(): String | + pay(hours): int
FitnessWatch:new@1,1 | - heartRate: int | - steps: int | + walk(steps) | + needsBreak(): boolean
Trainer *-- Contract
Trainer *-- FitnessWatch
::

## Coupling: how much must they know about each other?
Now the space between classes. The question is: **how much of B must I know to use B?** The less, the better.

::stack From glued together to a thin thread
cols: How A holds on to B | Example | How bad
{hot} A reaches into the inside of B | `sheet.rows.get(3).cells[2] = 8` | Very: any change inside B breaks A
{hot} Both share a global variable | `Global.currentUser` | Very: nobody sees who changes it
{warm} A tells B how to work | `print(text, true, false, 3)` | Medium: A knows the switches inside B
{good} A gives B exactly the data it needs | `pay(hours)` | Little
{good} A knows only a promise | `signal.start()` | Very little
::

```java
import java.util.*;

class TimeSheet {
    public final List<int[]> rows = new ArrayList<>();       // {day, start, end}
}

class PayOffice {
    int cents(TimeSheet sheet) {
        int hours = 0;
        for (int[] row : sheet.rows) hours += row[2] - row[1];   // knows the inside
        return hours * 3000;
    }
}

TimeSheet may = new TimeSheet();
may.rows.add(new int[] {4, 9, 13});
may.rows.add(new int[] {5, 14, 17});
System.out.println(new PayOffice().cents(may));
```
```python
class TimeSheet:
    def __init__(self) -> None:
        self.rows: list[list[int]] = []        # [day, start, end]

class PayOffice:
    def cents(self, sheet: TimeSheet) -> int:
        hours = 0
        for row in sheet.rows:
            hours += row[2] - row[1]           # knows the inside
        return hours * 3000

may = TimeSheet()
may.rows.append([4, 9, 13])
may.rows.append([5, 14, 17])
print(PayOffice().cents(may))
```
```text
21000
```

If tomorrow a row gets a lunch break or the start is stored in minutes, the pay office calculates nonsense, without any error message. Let the time sheet do its own counting:

```java
import java.util.*;

class CleanTimeSheet {
    private record Shift(int day, int start, int end) {}
    private final List<Shift> shifts = new ArrayList<>();

    void add(int day, int start, int end) { shifts.add(new Shift(day, start, end)); }
    int hours() { return shifts.stream().mapToInt(s -> s.end() - s.start()).sum(); }
}

class CleanPayOffice {
    int cents(int hours) { return hours * 3000; }            // needs one number
}

CleanTimeSheet june = new CleanTimeSheet();
june.add(4, 9, 13);
june.add(5, 14, 17);
System.out.println(new CleanPayOffice().cents(june.hours()));
```
```python
class CleanTimeSheet:
    def __init__(self) -> None:
        self._shifts: list[tuple[int, int, int]] = []

    def add(self, day: int, start: int, end: int) -> None:
        self._shifts.append((day, start, end))

    def hours(self) -> int:
        return sum(end - start for _, start, end in self._shifts)

class CleanPayOffice:
    def cents(self, hours: int) -> int:        # needs one number
        return hours * 3000

june = CleanTimeSheet()
june.add(4, 9, 13)
june.add(5, 14, 17)
print(CleanPayOffice().cents(june.hours()))
```
```text
21000
```

::flow What crosses the border?
TimeSheet:s@0,0 | PayOffice:bad@2,0
CleanTimeSheet:s@0,1 | CleanPayOffice:ok@2,1
TimeSheet => PayOffice: rows, columns, order, units
CleanTimeSheet +> CleanPayOffice: 7 hours
::

## The four corners
::stack Both questions together
cols: | Things inside belong together | Things inside do not
{plain} Few ties to others | **The goal.** Easy to read, to test, to move | Many small junk drawers
{plain} Many ties to others | Good parts, but glued together | The **god class**: does everything, knows everybody
::

::uml The god class knows everybody, and everybody knows it
GymSystem:bad@1,1 | + openDoor() | + payTrainer() | + sellDrink() | + bookCourse() | + sendMail()
Door@0,0 | Trainer@1,0 | Drink@2,0
Course@0,2 | Member@1,2 | Mail@2,2
! GymSystem <--> Door
! GymSystem <--> Trainer
! GymSystem <--> Drink
! GymSystem <--> Course
! GymSystem <--> Member
! GymSystem <--> Mail
::

You cannot have zero coupling. Classes that never talk do nothing. You want few ties, and thin ones.

## Three quick checks for your own design
1. **The name test.** Can you name the class without "and", "Helper" or "Manager"?
2. **The change test.** Take a typical wish. How many classes must you open? One or two is good.
3. **The test test.** Can you test the class alone, without building half of the program first?

> tip: How the other rules fit in|[Encapsulation](encapsulation.html), [interfaces](interfaces.html), [Law of Demeter](law-of-demeter.html) and [SOLID](solid.html) are all tools for this one goal: high cohesion, low coupling. If you forget all other names in an interview, remember these two.

## The official words
| They say | It means |
| **Tight coupling, loose coupling** | Classes know much about each other, or very little |
| **Content coupling** | One class reaches into the inside of another. The worst kind |
| **Common coupling** | Both share one global variable |
| **Control coupling** | One class hands in a switch that tells the other how to work |
| **Data coupling** | Only the needed data is handed over. The best kind |
| **LCOM (lack of cohesion of methods)** | A measured number. High means that the methods form islands |

!! Cohesion: what is inside belongs together. Coupling: what is outside is held with as few and as thin threads as possible.
!! If the methods of a class form two islands that use different fields, I cut it into two classes.
!! I pass the one number that is needed, not the whole object with its inside.

?? What does high cohesion mean?
Everything in the class serves one purpose, and its methods work with the same fields.
?? What does low coupling mean?
A class needs to know very little about other classes, so a change in one rarely touches the others.
?? How can you find out that a class should be split?
Draw which method uses which field. If separate islands appear, each island can be its own class.
?? Which kind of coupling is worst, and which is best?
Worst: reaching into the inside of another object or sharing global variables. Best: knowing only a small interface or passing simple data.
?? Is zero coupling the goal?
No. Classes must work together. The goal is few and thin connections.
